from django.db import transaction
from django.db.models import Count, Q
from django.http import Http404
from rest_framework import mixins, permissions, status, viewsets
from rest_framework.decorators import action
from rest_framework.exceptions import PermissionDenied, ValidationError
from rest_framework.parsers import FormParser, JSONParser, MultiPartParser
from rest_framework.response import Response
from rest_framework.throttling import ScopedRateThrottle
from rest_framework.views import APIView

from accounts.permissions import IsAuthorityStaff

from .models import Department, Issue, IssueImage, IssueUpdate
from .serializers import (
    AssignSerializer, DepartmentSerializer, EvidenceSubmitSerializer, ImageUploadSerializer, IssueCreateSerializer,
    IssueDetailSerializer, IssueImageSerializer, IssueListSerializer, StatusChangeSerializer, VerifySerializer,
)
from .uploads import upload_image
from .analytics import build_analytics
from .services import record_verification, submit_evidence
from .translation import LANGUAGES, translate_texts
from .workflow import can_submit_evidence, verification_block_reason

MAX_PHOTOS_PER_ISSUE = 5


class IssueViewSet(mixins.ListModelMixin,
                   mixins.RetrieveModelMixin,
                   mixins.CreateModelMixin,
                   viewsets.GenericViewSet):
    """
    GET  /api/issues/                    public feed (filters: ?category= &status=a,b &area= &search=
                                          &department=<id> &assigned_to=me)
    GET  /api/issues/stats/              counts per status (public)
    GET  /api/issues/analytics/          numbers for the public analytics page
    GET  /api/issues/CP-00042/           public case page (plain /api/issues/42/ works too)
    POST /api/issues/                    report a new issue (logged in)
    POST /api/issues/CP-00042/images/    add a photo to your own report
    POST /api/issues/CP-00042/status/    authority: move the case forward  {status, note}
    POST /api/issues/CP-00042/assign/    authority: set department/person  {department, assigned_to, note}
    POST /api/issues/CP-00042/evidence/  authority: completion photo + note -> awaiting verification
    POST /api/issues/CP-00042/verify/    citizen: {verdict: confirmed|disputed, comment, image?}

    There is no generic update/delete: every change goes through an action
    that records a timeline event.
    """

    lookup_value_regex = r'(?:CP-)?\d+'

    def get_queryset(self):
        # select_related / prefetch_related load linked rows in a few queries
        # instead of one query per issue (the "N+1 problem")
        return self.filter_issues(
            Issue.objects
            .select_related('reporter', 'department', 'assigned_to')
            .prefetch_related('images', 'updates__updated_by', 'evidence__submitted_by',
                              'evidence__verifications__citizen')
        )

    def filter_issues(self, qs):
        """Apply the ?category= &status= ... filters from the URL."""
        params = self.request.query_params
        if category := params.get('category'):
            qs = qs.filter(category=category)
        if statuses := params.get('status'):
            qs = qs.filter(status__in=statuses.split(','))  # ?status=in_progress,disputed
        if area := params.get('area'):
            qs = qs.filter(area__icontains=area)
        if search := params.get('search'):
            qs = qs.filter(Q(title__icontains=search) | Q(description__icontains=search))
        if department := params.get('department'):
            qs = qs.filter(department_id=department)
        if params.get('assigned_to') == 'me' and self.request.user.is_authenticated:
            qs = qs.filter(assigned_to=self.request.user)
        return qs

    def get_serializer_class(self):
        if self.action == 'list':
            return IssueListSerializer
        if self.action == 'create':
            return IssueCreateSerializer
        return IssueDetailSerializer

    def get_object(self):
        # Accept both "CP-00042" and "42"
        raw = self.kwargs['pk'].removeprefix('CP-')
        try:
            return self.get_queryset().get(pk=int(raw))
        except Issue.DoesNotExist:
            raise Http404

    def _case_page(self, issue):
        """Reload the issue (fresh timeline) and return the full case page."""
        fresh = self.get_queryset().get(pk=issue.pk)
        return Response(IssueDetailSerializer(fresh, context=self.get_serializer_context()).data)

    @action(detail=True, methods=['post'], parser_classes=[MultiPartParser],
            permission_classes=[permissions.IsAuthenticated])
    def images(self, request, pk=None):
        """Add a photo to your own report (multipart, field "image")."""
        issue = self.get_object()
        if issue.reporter_id != request.user.id:
            raise PermissionDenied('Only the person who reported this issue can add report photos.')
        if issue.images.count() >= MAX_PHOTOS_PER_ISSUE:
            raise ValidationError({'image': [f'An issue can have at most {MAX_PHOTOS_PER_ISSUE} photos.']})

        serializer = ImageUploadSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        url = upload_image(serializer.validated_data['image'], folder='issues')
        image = IssueImage.objects.create(issue=issue, image_url=url, uploaded_by=request.user)
        return Response(IssueImageSerializer(image).data, status=status.HTTP_201_CREATED)

    @action(detail=True, methods=['post'], url_path='status', permission_classes=[IsAuthorityStaff])
    def change_status(self, request, pk=None):
        """Authority moves the case to the next status, with an optional public note."""
        issue = self.get_object()
        serializer = StatusChangeSerializer(data=request.data, context={'issue': issue, 'request': request})
        serializer.is_valid(raise_exception=True)
        issue.change_status(serializer.validated_data['status'], request.user,
                            serializer.validated_data.get('note', '').strip())
        return self._case_page(issue)

    @action(detail=True, methods=['post'], permission_classes=[IsAuthorityStaff])
    def assign(self, request, pk=None):
        """Authority sets the responsible department (and optionally a staff member)."""
        issue = self.get_object()
        serializer = AssignSerializer(data=request.data, context={'issue': issue, 'request': request})
        serializer.is_valid(raise_exception=True)
        department = serializer.validated_data['department']
        person = serializer.validated_data.get('assigned_to')

        summary = f'Assigned to {department.name}' + (f' ({person.username})' if person else '') + '.'
        note = serializer.validated_data.get('note', '').strip()
        note = f'{summary} {note}'.strip()

        with transaction.atomic():
            issue.department = department
            issue.assigned_to = person
            issue.save(update_fields=['department', 'assigned_to', 'updated_at'])
            if issue.status in (Issue.Status.SUBMITTED, Issue.Status.UNDER_REVIEW):
                issue.change_status(Issue.Status.ASSIGNED, request.user, note)
            else:
                # Re-assignment of work already under way: record it without changing the status
                IssueUpdate.objects.create(issue=issue, old_status=issue.status, new_status=issue.status,
                                           note=note, updated_by=request.user)
        return self._case_page(issue)

    @action(detail=True, methods=['post'], parser_classes=[MultiPartParser], permission_classes=[IsAuthorityStaff])
    def evidence(self, request, pk=None):
        """Authority posts proof the work is done. The case then waits for CITIZENS to confirm it."""
        issue = self.get_object()
        if not can_submit_evidence(issue, request.user):
            raise ValidationError({'detail': 'Evidence can only be submitted while the work is in progress.'})
        serializer = EvidenceSubmitSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        # Upload only after every check passed, so rejected requests leave no stray photos
        url = upload_image(serializer.validated_data['image'], folder='evidence')
        submit_evidence(issue, request.user, serializer.validated_data['note'], url)
        return self._case_page(issue)

    @action(detail=True, methods=['post'], parser_classes=[MultiPartParser, FormParser, JSONParser],
            permission_classes=[permissions.IsAuthenticated])
    def verify(self, request, pk=None):
        """A citizen confirms the fix, or disputes it (a reason is required, a photo is welcome)."""
        issue = self.get_object()
        if reason := verification_block_reason(issue, request.user):
            raise PermissionDenied(reason)
        serializer = VerifySerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        image = serializer.validated_data.get('image')
        url = upload_image(image, folder='verifications') if image else ''
        record_verification(issue, request.user, serializer.validated_data['verdict'],
                            serializer.validated_data['comment'], url)
        return self._case_page(issue)

    @action(detail=False, methods=['get'])
    def stats(self, request):
        """Counts of issues per status, for dashboards (respects the same filters as the feed)."""
        rows = self.filter_issues(Issue.objects.all()).order_by().values('status').annotate(count=Count('id'))
        counts = {s.value: 0 for s in Issue.Status}
        counts.update({row['status']: row['count'] for row in rows})
        return Response({'total': sum(counts.values()), 'by_status': counts})


    @action(detail=False, methods=['get'])
    def analytics(self, request):
        """Public accountability numbers: workload, speed, and how often citizens accept official fixes."""
        return Response(build_analytics())


class DepartmentViewSet(viewsets.ReadOnlyModelViewSet):
    """GET /api/departments/ : list of departments (for the assign form). Public information."""

    queryset = Department.objects.order_by('municipality', 'name')
    serializer_class = DepartmentSerializer
    pagination_class = None


class TranslateView(APIView):
    """
    POST /api/translate/  {"target": "ne", "texts": ["Deep pothole near…", …]}
    → {"translations": {"Deep pothole near…": "…गहिरो खाल्डो", …}}

    Open to everyone (visitors read reports too). Limited in size, and rate-limited per
    visitor, so it can't be used as a free general-purpose translator.
    """
    permission_classes = [permissions.AllowAny]
    throttle_classes = [ScopedRateThrottle]
    throttle_scope = 'translate'
    MAX_TEXTS = 60
    MAX_LENGTH = 3000

    def post(self, request):
        target = request.data.get('target')
        texts = request.data.get('texts')
        if target not in LANGUAGES:
            raise ValidationError({'target': f'Must be one of: {", ".join(LANGUAGES)}.'})
        if not isinstance(texts, list) or not all(isinstance(t, str) for t in texts):
            raise ValidationError({'texts': 'Must be a list of strings.'})
        if len(texts) > self.MAX_TEXTS:
            raise ValidationError({'texts': f'At most {self.MAX_TEXTS} texts per request.'})
        if any(len(t) > self.MAX_LENGTH for t in texts):
            raise ValidationError({'texts': f'Each text can be at most {self.MAX_LENGTH} characters.'})
        texts = [t for t in texts if t.strip()]
        return Response({'translations': translate_texts(texts, target)})

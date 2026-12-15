from django.db.models import Q
from django.http import Http404
from rest_framework import mixins, permissions, status, viewsets
from rest_framework.decorators import action
from rest_framework.exceptions import PermissionDenied, ValidationError
from rest_framework.parsers import MultiPartParser
from rest_framework.response import Response

from .models import Issue, IssueImage
from .serializers import (
    ImageUploadSerializer, IssueCreateSerializer, IssueDetailSerializer, IssueImageSerializer, IssueListSerializer,
)
from .uploads import upload_image

MAX_PHOTOS_PER_ISSUE = 5


class IssueViewSet(mixins.ListModelMixin,
                   mixins.RetrieveModelMixin,
                   mixins.CreateModelMixin,
                   viewsets.GenericViewSet):
    """
    GET  /api/issues/            public feed  (filters: ?category= &status= &area= &search=)
    GET  /api/issues/CP-00042/   public case page (plain /api/issues/42/ works too)
    POST /api/issues/            report a new issue (must be logged in)

    No update/delete here on purpose: status changes go through the authority
    workflow (next steps) so the timeline is always recorded.
    """

    lookup_value_regex = r'(?:CP-)?\d+'

    def get_queryset(self):
        # select_related / prefetch_related load linked rows in a few queries
        # instead of one query per issue (the "N+1 problem")
        qs = (Issue.objects
              .select_related('reporter', 'department', 'assigned_to')
              .prefetch_related('images', 'updates__updated_by'))

        params = self.request.query_params
        if category := params.get('category'):
            qs = qs.filter(category=category)
        if status := params.get('status'):
            qs = qs.filter(status__in=status.split(','))  # ?status=in_progress,disputed
        if area := params.get('area'):
            qs = qs.filter(area__icontains=area)
        if search := params.get('search'):
            qs = qs.filter(Q(title__icontains=search) | Q(description__icontains=search))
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

    @action(detail=True, methods=['post'], parser_classes=[MultiPartParser],
            permission_classes=[permissions.IsAuthenticated])
    def images(self, request, pk=None):
        """POST /api/issues/CP-00042/images/ (multipart, field "image"): add a photo to your own report."""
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

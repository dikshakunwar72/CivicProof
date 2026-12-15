from django.db.models import Q
from django.http import Http404
from rest_framework import mixins, viewsets

from .models import Issue
from .serializers import IssueCreateSerializer, IssueDetailSerializer, IssueListSerializer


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

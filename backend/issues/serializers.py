from django.db import transaction
from rest_framework import serializers

from .models import Issue, IssueImage, IssueUpdate
from .uploads import validate_image

# Rough bounding box around Nepal: reject pins dropped in the ocean by mistake
NEPAL_LAT = (26.3, 30.5)
NEPAL_LNG = (80.0, 88.3)


class IssueImageSerializer(serializers.ModelSerializer):
    class Meta:
        model = IssueImage
        fields = ('id', 'image_url', 'uploaded_at')


class ImageUploadSerializer(serializers.Serializer):
    """Validates a multipart upload with one field: image."""

    image = serializers.ImageField(validators=[validate_image])


class IssueUpdateSerializer(serializers.ModelSerializer):
    """One timeline event, with human-readable labels for the frontend."""

    old_status_label = serializers.CharField(source='get_old_status_display', read_only=True)
    new_status_label = serializers.CharField(source='get_new_status_display', read_only=True)
    updated_by = serializers.CharField(source='updated_by.username', read_only=True)
    updated_by_role = serializers.CharField(source='updated_by.role', read_only=True)

    class Meta:
        model = IssueUpdate
        fields = ('id', 'old_status', 'old_status_label', 'new_status', 'new_status_label',
                  'note', 'updated_by', 'updated_by_role', 'created_at')


class IssueListSerializer(serializers.ModelSerializer):
    """Compact version for the public feed and map pins."""

    category_label = serializers.CharField(source='get_category_display', read_only=True)
    status_label = serializers.CharField(source='get_status_display', read_only=True)
    reporter = serializers.CharField(source='reporter.username', read_only=True)
    thumbnail = serializers.SerializerMethodField()

    class Meta:
        model = Issue
        fields = ('id', 'case_id', 'title', 'category', 'category_label', 'status', 'status_label',
                  'latitude', 'longitude', 'area', 'reporter', 'thumbnail', 'created_at')

    def get_thumbnail(self, issue):
        # Uses the prefetched images (see the view), so this causes no extra queries
        images = issue.images.all()
        return images[0].image_url if images else None


class IssueDetailSerializer(IssueListSerializer):
    """Full case page: everything in the list version plus description, assignment, photos and timeline."""

    department = serializers.CharField(source='department.name', read_only=True, default=None)
    assigned_to = serializers.CharField(source='assigned_to.username', read_only=True, default=None)
    images = IssueImageSerializer(many=True, read_only=True)
    timeline = IssueUpdateSerializer(source='updates', many=True, read_only=True)

    class Meta(IssueListSerializer.Meta):
        fields = IssueListSerializer.Meta.fields + (
            'description', 'department', 'assigned_to', 'images', 'timeline', 'updated_at',
        )


class IssueCreateSerializer(serializers.ModelSerializer):
    """What a citizen sends when reporting. Status, reporter, etc. are set by the server, never by the client."""

    class Meta:
        model = Issue
        fields = ('id', 'title', 'description', 'category', 'latitude', 'longitude', 'area')

    def validate_latitude(self, value):
        if not NEPAL_LAT[0] <= value <= NEPAL_LAT[1]:
            raise serializers.ValidationError('Location must be inside Nepal.')
        return value

    def validate_longitude(self, value):
        if not NEPAL_LNG[0] <= value <= NEPAL_LNG[1]:
            raise serializers.ValidationError('Location must be inside Nepal.')
        return value

    def create(self, validated_data):
        user = self.context['request'].user
        with transaction.atomic():
            issue = Issue.objects.create(reporter=user, **validated_data)
            # First timeline event: the report itself
            IssueUpdate.objects.create(
                issue=issue, old_status='', new_status=Issue.Status.SUBMITTED,
                note='Issue reported', updated_by=user,
            )
        return issue

    def to_representation(self, issue):
        # After creating, reply with the full case page (including case_id and timeline)
        return IssueDetailSerializer(issue, context=self.context).data

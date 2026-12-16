from django.db import transaction
from rest_framework import serializers

from accounts.models import User

from .models import Department, Issue, IssueImage, IssueUpdate, ResolutionEvidence, Verification
from .uploads import validate_image
from .workflow import (
    ASSIGNABLE, CONFIRMATIONS_NEEDED, NOTE_REQUIRED, allowed_status_changes, can_submit_evidence, is_staff_user,
    verification_block_reason,
)

# Rough bounding box around Nepal: reject pins dropped in the ocean by mistake
NEPAL_LAT = (26.3, 30.5)
NEPAL_LNG = (80.0, 88.3)


class IssueImageSerializer(serializers.ModelSerializer):
    class Meta:
        model = IssueImage
        fields = ('id', 'image_url', 'uploaded_at', 'credit', 'credit_url')


class DepartmentSerializer(serializers.ModelSerializer):
    class Meta:
        model = Department
        fields = ('id', 'name', 'municipality', 'contact_email', 'contact_phone')


class StatusChangeSerializer(serializers.Serializer):
    """Body of POST /api/issues/<id>/status/"""

    status = serializers.ChoiceField(choices=Issue.Status.choices)
    note = serializers.CharField(required=False, allow_blank=True, max_length=2000)

    def validate(self, data):
        issue, user = self.context['issue'], self.context['request'].user
        if data['status'] not in allowed_status_changes(issue, user):
            current = issue.get_status_display()
            raise serializers.ValidationError(
                {'status': [f'Cannot change status from "{current}" to "{data["status"]}".']})
        if data['status'] in NOTE_REQUIRED and not data.get('note', '').strip():
            raise serializers.ValidationError({'note': ['Please explain the reason. It will be shown publicly.']})
        return data


class AssignSerializer(serializers.Serializer):
    """Body of POST /api/issues/<id>/assign/"""

    department = serializers.PrimaryKeyRelatedField(queryset=Department.objects.all())
    assigned_to = serializers.PrimaryKeyRelatedField(
        queryset=User.objects.filter(role__in=[User.Role.AUTHORITY, User.Role.ADMIN], is_active=True),
        required=False, allow_null=True,
    )
    note = serializers.CharField(required=False, allow_blank=True, max_length=2000)

    def validate(self, data):
        if self.context['issue'].status not in ASSIGNABLE:
            raise serializers.ValidationError('This case is closed and can no longer be assigned.')
        return data


class ImageUploadSerializer(serializers.Serializer):
    """Validates a multipart upload with one field: image."""

    image = serializers.ImageField(validators=[validate_image])


class EvidenceSubmitSerializer(serializers.Serializer):
    """Body of POST /api/issues/<id>/evidence/ (multipart): the "after" photo and what was done."""

    image = serializers.ImageField(validators=[validate_image])
    note = serializers.CharField(max_length=2000)

    def validate_note(self, value):
        if len(value.strip()) < 10:
            raise serializers.ValidationError('Describe what was done (at least 10 characters).')
        return value.strip()


class VerifySerializer(serializers.Serializer):
    """Body of POST /api/issues/<id>/verify/ : a citizen's verdict, optional comment and photo."""

    verdict = serializers.ChoiceField(choices=Verification.Verdict.choices)
    comment = serializers.CharField(required=False, allow_blank=True, max_length=2000)
    image = serializers.ImageField(required=False, validators=[validate_image])

    def validate(self, data):
        data['comment'] = data.get('comment', '').strip()
        if data['verdict'] == Verification.Verdict.DISPUTED and not data['comment']:
            raise serializers.ValidationError(
                {'comment': ['Please say what is still wrong. The authority needs to know what to fix.']})
        return data


class VerificationSerializer(serializers.ModelSerializer):
    verdict_label = serializers.CharField(source='get_verdict_display', read_only=True)
    citizen = serializers.CharField(source='citizen.username', read_only=True)
    is_reporter = serializers.SerializerMethodField()

    class Meta:
        model = Verification
        fields = ('id', 'verdict', 'verdict_label', 'comment', 'image_url', 'credit', 'credit_url',
                  'citizen', 'is_reporter', 'created_at')

    def get_is_reporter(self, verification):
        return verification.citizen_id == verification.evidence.issue.reporter_id


class ResolutionEvidenceSerializer(serializers.ModelSerializer):
    submitted_by = serializers.CharField(source='submitted_by.username', read_only=True)
    verifications = VerificationSerializer(many=True, read_only=True)

    class Meta:
        model = ResolutionEvidence
        fields = ('id', 'note', 'image_url', 'credit', 'credit_url', 'submitted_by', 'created_at', 'verifications')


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
    department = serializers.CharField(source='department.name', read_only=True, default=None)
    thumbnail = serializers.SerializerMethodField()

    class Meta:
        model = Issue
        fields = ('id', 'case_id', 'title', 'category', 'category_label', 'status', 'status_label',
                  'latitude', 'longitude', 'area', 'reporter', 'department', 'thumbnail', 'created_at', 'updated_at')

    def get_thumbnail(self, issue):
        # Uses the prefetched images (see the view), so this causes no extra queries
        images = issue.images.all()
        return images[0].image_url if images else None


class IssueDetailSerializer(IssueListSerializer):
    """Full case page: everything in the list version plus description, assignment, photos and timeline."""

    assigned_to = serializers.CharField(source='assigned_to.username', read_only=True, default=None)
    images = IssueImageSerializer(many=True, read_only=True)
    timeline = IssueUpdateSerializer(source='updates', many=True, read_only=True)
    # What the CURRENT user may do with this issue: the frontend shows only these buttons
    available_status_changes = serializers.SerializerMethodField()
    can_assign = serializers.SerializerMethodField()
    # Completion evidence (newest round last) and what this user may do about it
    evidence = ResolutionEvidenceSerializer(many=True, read_only=True)
    can_submit_evidence = serializers.SerializerMethodField()
    verify_blocked_reason = serializers.SerializerMethodField()
    confirmations_needed = serializers.SerializerMethodField()

    class Meta(IssueListSerializer.Meta):
        fields = IssueListSerializer.Meta.fields + (
            'description', 'department_id', 'assigned_to', 'assigned_to_id',
            'images', 'timeline', 'available_status_changes', 'can_assign',
            'evidence', 'can_submit_evidence', 'verify_blocked_reason', 'confirmations_needed',
        )

    def _user(self):
        request = self.context.get('request')
        return request.user if request else None

    def get_available_status_changes(self, issue):
        return allowed_status_changes(issue, self._user())

    def get_can_assign(self, issue):
        return is_staff_user(self._user()) and issue.status in ASSIGNABLE

    def get_can_submit_evidence(self, issue):
        return can_submit_evidence(issue, self._user())

    def get_verify_blocked_reason(self, issue):
        return verification_block_reason(issue, self._user())

    def get_confirmations_needed(self, issue):
        return CONFIRMATIONS_NEEDED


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

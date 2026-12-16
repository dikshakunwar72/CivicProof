from django.contrib import admin

from .models import Department, Issue, IssueImage, IssueUpdate, ResolutionEvidence, Verification


@admin.register(Department)
class DepartmentAdmin(admin.ModelAdmin):
    list_display = ('name', 'municipality', 'contact_email', 'contact_phone')
    search_fields = ('name', 'municipality')


class IssueImageInline(admin.TabularInline):
    model = IssueImage
    extra = 0


class IssueUpdateInline(admin.TabularInline):
    """Timeline shown inside the issue page. Read-only: history must not be edited."""

    model = IssueUpdate
    extra = 0
    can_delete = False
    readonly_fields = ('old_status', 'new_status', 'note', 'updated_by', 'created_at')

    def has_add_permission(self, request, obj=None):
        return False


class EvidenceInline(admin.StackedInline):
    model = ResolutionEvidence
    extra = 0
    readonly_fields = ('submitted_by', 'created_at')


class VerificationInline(admin.TabularInline):
    model = Verification
    extra = 0
    readonly_fields = ('citizen', 'verdict', 'created_at')


@admin.register(ResolutionEvidence)
class ResolutionEvidenceAdmin(admin.ModelAdmin):
    list_display = ('issue', 'submitted_by', 'created_at')
    inlines = [VerificationInline]


@admin.register(Issue)
class IssueAdmin(admin.ModelAdmin):
    list_display = ('case_id', 'title', 'category', 'status', 'area', 'reporter', 'department', 'created_at')
    list_filter = ('status', 'category', 'department')
    search_fields = ('title', 'description', 'area')
    # Status is changed through change_status() so the timeline stays complete
    readonly_fields = ('status', 'created_at', 'updated_at')
    inlines = [IssueImageInline, EvidenceInline, IssueUpdateInline]

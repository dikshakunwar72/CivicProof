from django.contrib import admin
from django.contrib.auth.admin import UserAdmin

from .models import User


@admin.register(User)
class CivicProofUserAdmin(UserAdmin):
    # Columns shown in the user list
    list_display = ('username', 'email', 'role', 'is_active', 'date_joined')
    list_filter = ('role', 'is_active', 'is_staff')

    # Add our extra fields to the built-in edit and create forms
    fieldsets = UserAdmin.fieldsets + (
        ('CivicProof', {'fields': ('role', 'phone')}),
    )
    add_fieldsets = UserAdmin.add_fieldsets + (
        ('CivicProof', {'fields': ('email', 'role', 'phone')}),
    )

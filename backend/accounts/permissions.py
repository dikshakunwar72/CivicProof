from rest_framework.permissions import BasePermission

from .models import User


class IsAuthorityStaff(BasePermission):
    """Allows access only to logged-in authority staff or administrators."""

    message = 'Only authority staff can do this.'

    def has_permission(self, request, view):
        user = request.user
        return bool(user and user.is_authenticated and user.role in (User.Role.AUTHORITY, User.Role.ADMIN))

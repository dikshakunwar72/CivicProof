from rest_framework import generics, permissions
from rest_framework_simplejwt.views import TokenObtainPairView

from .models import User
from .permissions import IsAuthorityStaff
from .serializers import CivicProofTokenSerializer, RegisterSerializer, UserSerializer


class RegisterView(generics.CreateAPIView):
    """POST /api/auth/register/ : anyone can create a citizen account."""

    serializer_class = RegisterSerializer
    permission_classes = (permissions.AllowAny,)


class LoginView(TokenObtainPairView):
    """POST /api/auth/login/ : username + password in, access + refresh tokens out."""

    serializer_class = CivicProofTokenSerializer


class MeView(generics.RetrieveUpdateAPIView):
    """GET/PATCH /api/auth/me/ : the logged-in user's own profile."""

    serializer_class = UserSerializer
    permission_classes = (permissions.IsAuthenticated,)

    def get_object(self):
        return self.request.user


class StaffListView(generics.ListAPIView):
    """GET /api/auth/staff/ : authority staff who can be assigned issues (authority only)."""

    serializer_class = UserSerializer
    permission_classes = (IsAuthorityStaff,)
    pagination_class = None
    queryset = User.objects.filter(role__in=[User.Role.AUTHORITY, User.Role.ADMIN], is_active=True).order_by('username')

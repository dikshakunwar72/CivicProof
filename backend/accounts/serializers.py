from django.contrib.auth.password_validation import validate_password
from rest_framework import serializers
from rest_framework_simplejwt.serializers import TokenObtainPairSerializer

from .models import User


class UserSerializer(serializers.ModelSerializer):
    """Turns a User into JSON for the API (never includes the password)."""

    class Meta:
        model = User
        fields = ('id', 'username', 'email', 'first_name', 'last_name', 'phone', 'role')
        read_only_fields = ('id', 'role')


class RegisterSerializer(serializers.ModelSerializer):
    """Validates sign-up data and creates a new citizen account."""

    password = serializers.CharField(write_only=True, validators=[validate_password])

    class Meta:
        model = User
        fields = ('id', 'username', 'email', 'password', 'first_name', 'last_name', 'phone')

    def create(self, validated_data):
        # create_user() hashes the password; role is always citizen on self sign-up
        return User.objects.create_user(**validated_data, role=User.Role.CITIZEN)


class CivicProofTokenSerializer(TokenObtainPairSerializer):
    """Login: adds username and role into the JWT so the frontend knows who is logged in."""

    @classmethod
    def get_token(cls, user):
        token = super().get_token(user)
        token['username'] = user.username
        token['role'] = user.role
        return token

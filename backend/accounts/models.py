from django.contrib.auth.models import AbstractUser
from django.db import models


class User(AbstractUser):
    """CivicProof user.

    AbstractUser already provides: username, first_name, last_name, email,
    password (stored as a hash), is_staff, is_superuser, is_active,
    date_joined, last_login. We only add what CivicProof needs on top.
    """

    class Role(models.TextChoices):
        CITIZEN = 'citizen', 'Citizen'
        AUTHORITY = 'authority', 'Authority staff'
        ADMIN = 'admin', 'Administrator'

    role = models.CharField(max_length=20, choices=Role.choices, default=Role.CITIZEN)
    email = models.EmailField(unique=True)
    phone = models.CharField(max_length=20, blank=True)

    def __str__(self):
        return f'{self.username} ({self.get_role_display()})'

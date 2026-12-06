from django.contrib.auth.models import AnonymousUser
from django.core import signing
from rest_framework import authentication, exceptions, permissions

SALT = "autoflow.access"
MAX_AGE = 60 * 60 * 12  # tokens last 12 hours


class SharedTokenAuthentication(authentication.BaseAuthentication):
    """Bearer token issued by /api/auth/login/ after the shared password is entered."""

    def authenticate(self, request):
        header = request.headers.get("Authorization", "")
        if not header.startswith("Bearer "):
            return None
        try:
            signing.loads(header[7:], salt=SALT, max_age=MAX_AGE)
        except signing.BadSignature:
            raise exceptions.AuthenticationFailed("Session expired. Please sign in again.")
        return (AnonymousUser(), "access-token")

    def authenticate_header(self, request):
        return "Bearer"  # makes DRF answer 401 instead of 403


class HasAccessToken(permissions.BasePermission):
    def has_permission(self, request, view):
        return bool(request.auth)

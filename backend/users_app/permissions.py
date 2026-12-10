from rest_framework.permissions import BasePermission


class IsOfficeAdmin(BasePermission):
    """Office administrators are staff users; technicians are not."""

    def has_permission(self, request, view):
        user = request.user
        return bool(user and user.is_authenticated and user.is_staff)

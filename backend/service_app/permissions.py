from rest_framework.permissions import BasePermission

from .models import LocationAssignment


def is_assigned(user, location_id):
    return LocationAssignment.objects.filter(technician=user, location_id=location_id).exists()


class IsOfficeAdminOrAssignedTechnician(BasePermission):
    """Office Admins: full access. Technicians: read-only, assigned locations only.

    The view's ``technician_location_id(request)`` names the location a
    technician request concerns, or returns None if the request is not one a
    technician may make (lists, unknown records, ...). A missing record and an
    unassigned one both get 403, so technicians cannot probe which ids exist.
    """

    def has_permission(self, request, view):
        user = request.user
        if not (user and user.is_authenticated):
            return False
        if user.is_staff:
            return True
        if request.method not in ("GET", "HEAD"):
            return False
        location_id = view.technician_location_id(request)
        return location_id is not None and is_assigned(user, location_id)

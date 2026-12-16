@'
from rest_framework.permissions import BasePermission


class IsLoggedIn(BasePermission):
    message = "You must be logged in."

    def has_permission(self, request, view):
        return bool(request.user and request.user.is_authenticated)


def is_leader(user):
    return getattr(user, "role", None) == "leader"


def is_member(user):
    return getattr(user, "role", None) == "member"
'@ | Set-Content -Path planner\permissions.py -Encoding utf8
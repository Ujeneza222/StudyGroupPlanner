from django.db.models import Count, Q
from django.utils.dateparse import parse_datetime
from rest_framework import status
from rest_framework.response import Response
from rest_framework.views import APIView

from .models import Group, Member, Session
from .permissions import IsLoggedIn, is_leader, is_member


def error(message, code):
    return Response({"error": message}, status=code)


def find(model, pk):
    try:
        return model.objects.get(pk=pk)
    except model.DoesNotExist:
        return None


def owns(group, user):
    return str(group.leader_id) == str(user.id)


def clean_name(data):
    name = data.get("name")
    if not isinstance(name, str) or not name.strip():
        return None
    return name.strip()[:100]


class GroupList(APIView):
    permission_classes = [IsLoggedIn]

    def get(self, request):
        try:
            page = int(request.query_params.get("page", 1))
            size = int(request.query_params.get("page_size", 10))
            if page < 1 or not 1 <= size <= 50:
                raise ValueError
        except ValueError:
            return error("page and page_size must be positive numbers (page_size max 50).", 400)
        qs = Group.objects.order_by("id")
        total = qs.count()
        start = (page - 1) * size
        rows = list(qs[start:start + size].values("id", "name", "leader_id"))
        return Response({"count": total, "page": page, "page_size": size, "results": rows})

    def post(self, request):
        if not is_leader(request.user):
            return error("Only leaders can create groups.", 403)
        name = clean_name(request.data)
        if not name:
            return error("name is required and cannot be empty.", 400)
        group = Group.objects.create(name=name, leader_id=request.user.id)
        return Response({"id": group.id, "name": group.name, "leader_id": group.leader_id}, status=201)


class GroupDetail(APIView):
    permission_classes = [IsLoggedIn]

    def get(self, request, pk):
        group = find(Group, pk)
        if not group:
            return error("Group not found.", 404)
        return Response({"id": group.id, "name": group.name, "leader_id": group.leader_id})

    def patch(self, request, pk):
        group = find(Group, pk)
        if not group:
            return error("Group not found.", 404)
        if not (is_leader(request.user) and owns(group, request.user)):
            return error("Only the leader of this group can edit it.", 403)
        name = clean_name(request.data)
        if not name:
            return error("name is required and cannot be empty.", 400)
        group.name = name
        group.save()
        return Response({"id": group.id, "name": group.name, "leader_id": group.leader_id})

    def delete(self, request, pk):
        group = find(Group, pk)
        if not group:
            return error("Group not found.", 404)
        if not (is_leader(request.user) and owns(group, request.user)):
            return error("Only the leader of this group can delete it.", 403)
        group.delete()
        return Response(status=204)


class SessionList(APIView):
    permission_classes = [IsLoggedIn]

    def get(self, request, pk):
        group = find(Group, pk)
        if not group:
            return error("Group not found.", 404)
        rows = Session.objects.filter(group=group).order_by("session_time")
        return Response(list(rows.values("id", "group_id", "session_time", "topic")))

    def post(self, request, pk):
        group = find(Group, pk)
        if not group:
            return error("Group not found.", 404)
        if not (is_leader(request.user) and owns(group, request.user)):
            return error("Only the leader of this group can schedule sessions.", 403)
        topic = request.data.get("topic")
        raw_time = request.data.get("session_time")
        if not isinstance(topic, str) or not topic.strip():
            return error("topic is required and cannot be empty.", 400)
        when = parse_datetime(raw_time) if isinstance(raw_time, str) else None
        if when is None:
            return error("session_time must be a valid date and time, e.g. 2026-12-05T16:00:00Z.", 400)
        session = Session.objects.create(group=group, session_time=when, topic=topic.strip())
        return Response(
            {"id": session.id, "group_id": group.id, "session_time": session.session_time, "topic": session.topic},
            status=201,
        )


class JoinGroup(APIView):
    permission_classes = [IsLoggedIn]

    def post(self, request, pk):
        group = find(Group, pk)
        if not group:
            return error("Group not found.", 404)
        if not is_member(request.user):
            return error("Only members can join a group.", 403)
        if Member.objects.filter(group=group, user_id=request.user.id).exists():
            return error("You already joined this group.", 400)
        Member.objects.create(group=group, user_id=request.user.id)
        return Response({"group_id": group.id, "joined": True}, status=201)


class ConfirmAttendance(APIView):
    permission_classes = [IsLoggedIn]

    def post(self, request, pk):
        session = find(Session, pk)
        if not session:
            return error("Session not found.", 404)
        if not is_member(request.user):
            return error("Only members can confirm attendance.", 403)
        membership = Member.objects.filter(group_id=session.group_id, user_id=request.user.id).first()
        if not membership:
            return error("Join this group before confirming attendance.", 403)
        membership.confirmed = True
        membership.save()
        return Response({"session_id": session.id, "confirmed": True})


class AttendanceAnalytics(APIView):
    permission_classes = [IsLoggedIn]

    def get(self, request):
        if not is_leader(request.user):
            return error("Only leaders can view analytics.", 403)
        groups = (
            Group.objects.filter(leader_id=request.user.id)
            .annotate(
                members=Count("member"),
                confirmed=Count("member", filter=Q(member__confirmed=True)),
            )
            .order_by("id")
        )
        data = [
            {"group_id": g.id, "group": g.name, "members": g.members, "confirmed": g.confirmed}
            for g in groups
        ]
        return Response(data)

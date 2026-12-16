from datetime import datetime, timezone

from django.db import transaction
from rest_framework.decorators import api_view
from rest_framework.exceptions import NotFound, ParseError, PermissionDenied
from rest_framework.response import Response

from . import db

LEADER_ONLY_SESSION = 'Only the group leader can schedule sessions.'


# ---------- helpers ----------

def body(request):
    if not isinstance(request.data, dict):
        raise ParseError('Send a JSON object.')
    return request.data


def clean_text(data, field, max_len, required=True):
    value = data.get(field)
    if value is None and not required:
        return None
    if not isinstance(value, str) or not value.strip():
        raise ParseError(f'{field} is required.')
    value = value.strip()
    if len(value) > max_len:
        raise ParseError(f'{field} must be at most {max_len} characters.')
    return value


def parse_time(data, field, required=True):
    value = data.get(field)
    if value is None and not required:
        return None
    try:
        dt = datetime.fromisoformat(value.strip().replace('Z', '+00:00'))
    except (AttributeError, ValueError):
        raise ParseError(f'{field} must be an ISO date-time, e.g. 2026-12-01T10:00:00Z.')
    return dt if dt.tzinfo else dt.replace(tzinfo=timezone.utc)


def int_param(request, name, default, low, high):
    try:
        n = int(request.query_params.get(name, default))
    except ValueError:
        raise ParseError(f'{name} must be a number.')
    if not low <= n <= high:
        raise ParseError(f'{name} must be between {low} and {high}.')
    return n


def get_group(pk):
    group = db.fetch_one('select id, name, leader_id from public.groups where id = %s', [pk])
    if not group:
        raise NotFound('Group not found.')
    return group


def is_leader(group, user):
    return str(group['leader_id']) == str(user.id)


# ---------- endpoints ----------

@api_view(['GET'])
def me(request):
    u = request.user
    return Response({'id': u.id, 'email': u.email, 'role': u.role})


GROUPS_SQL = """
select g.id, g.name, g.leader_id,
       g.leader_id = %s as is_leader,
       exists (select 1 from public.members m
               where m.group_id = g.id and m.user_id = %s) as is_member,
       (select count(*) from public.members m where m.group_id = g.id) as member_count,
       n.topic as next_topic, n.session_time as next_time
from public.groups g
left join lateral (
    select s.topic, s.session_time from public.sessions s
    where s.group_id = g.id and s.session_time >= now()
    order by s.session_time limit 1
) n on true
order by g.id
limit %s offset %s
"""


@api_view(['GET', 'POST'])
def groups(request):
    user = request.user
    if request.method == 'POST':
        if user.role != 'leader':
            raise PermissionDenied('Only leaders can create groups.')
        name = clean_text(body(request), 'name', 100)
        with transaction.atomic():
            group = db.fetch_one(
                'insert into public.groups (name, leader_id) values (%s, %s) '
                'returning id, name, leader_id', [name, user.id])
            db.execute('insert into public.members (group_id, user_id) values (%s, %s) '
                       'on conflict do nothing', [group['id'], user.id])
        return Response(group, status=201)

    page = int_param(request, 'page', 1, 1, 100000)
    size = int_param(request, 'page_size', 9, 1, 50)
    total = db.fetch_one('select count(*) as n from public.groups')['n']
    rows = db.fetch_all(GROUPS_SQL, [user.id, user.id, size, (page - 1) * size])
    return Response({'count': total, 'page': page, 'page_size': size, 'results': rows})


@api_view(['GET', 'PATCH', 'DELETE'])
def group_detail(request, pk):
    group, user = get_group(pk), request.user
    if request.method == 'GET':
        members = db.fetch_all(
            'select m.user_id, p.full_name from public.members m '
            'left join public.profiles p on p.id = m.user_id where m.group_id = %s', [pk])
        ids = [str(m['user_id']) for m in members]
        names = {str(m['user_id']): m['full_name'] for m in members}
        return Response({
            **group,
            'is_leader': is_leader(group, user),
            'is_member': str(user.id) in ids,
            'members': [{'user_id': i, 'name': names.get(i),
                         'is_leader': i == str(group['leader_id']),
                         'is_you': i == str(user.id)} for i in ids],
        })
    if not is_leader(group, user):
        raise PermissionDenied('Only the group leader can change this group.')
    if request.method == 'DELETE':
        db.execute('delete from public.groups where id = %s', [pk])
        return Response(status=204)
    name = clean_text(body(request), 'name', 100)
    return Response(db.fetch_one(
        'update public.groups set name = %s where id = %s returning id, name, leader_id',
        [name, pk]))


@api_view(['POST'])
def join_group(request, pk):
    get_group(pk)
    db.execute('insert into public.members (group_id, user_id) values (%s, %s) '
               'on conflict do nothing', [pk, request.user.id])
    return Response({'joined': True}, status=201)


SESSIONS_SQL = """
select s.id, s.group_id, s.session_time, s.topic,
       (select count(*) from public.attendance a
        where a.session_id = s.id and a.confirmed) as confirmed_count,
       exists (select 1 from public.attendance a
               where a.session_id = s.id and a.user_id = %s and a.confirmed) as my_confirmed
from public.sessions s
where s.group_id = %s {upcoming}
order by s.session_time
"""


@api_view(['GET', 'POST'])
def group_sessions(request, pk):
    group, user = get_group(pk), request.user
    if request.method == 'POST':
        # The rule lives HERE, on the server: hiding a button in the browser protects nothing.
        if not is_leader(group, user):
            raise PermissionDenied(LEADER_ONLY_SESSION)
        data = body(request)
        topic = clean_text(data, 'topic', 200)
        session_time = parse_time(data, 'session_time')
        row = db.fetch_one(
            'insert into public.sessions (group_id, session_time, topic) values (%s, %s, %s) '
            'returning id, group_id, session_time, topic', [pk, session_time, topic])
        return Response(row, status=201)

    upcoming = 'and s.session_time >= now()' if request.query_params.get('upcoming') == '1' else ''
    return Response(db.fetch_all(SESSIONS_SQL.format(upcoming=upcoming), [user.id, pk]))


@api_view(['PATCH', 'DELETE'])
def session_detail(request, pk):
    session = db.fetch_one(
        'select s.id, g.leader_id from public.sessions s '
        'join public.groups g on g.id = s.group_id where s.id = %s', [pk])
    if not session:
        raise NotFound('Session not found.')
    if str(session['leader_id']) != str(request.user.id):
        raise PermissionDenied('Only the group leader can change sessions.')
    if request.method == 'DELETE':
        db.execute('delete from public.sessions where id = %s', [pk])
        return Response(status=204)
    data = body(request)
    topic = clean_text(data, 'topic', 200, required=False)
    session_time = parse_time(data, 'session_time', required=False)
    if topic is None and session_time is None:
        raise ParseError('Send topic or session_time.')
    return Response(db.fetch_one(
        'update public.sessions set topic = coalesce(%s, topic), '
        'session_time = coalesce(%s, session_time) where id = %s '
        'returning id, group_id, session_time, topic', [topic, session_time, pk]))


@api_view(['POST', 'DELETE'])
def confirm_attendance(request, pk):
    session = db.fetch_one('select id, group_id from public.sessions where id = %s', [pk])
    if not session:
        raise NotFound('Session not found.')
    member = db.fetch_one('select 1 as ok from public.members where group_id = %s and user_id = %s',
                          [session['group_id'], request.user.id])
    if not member:
        raise PermissionDenied('Only group members can confirm attendance. Join the group first.')
    confirmed = request.method == 'POST'
    db.execute('insert into public.attendance (session_id, user_id, confirmed) values (%s, %s, %s) '
               'on conflict (session_id, user_id) do update set confirmed = excluded.confirmed',
               [pk, request.user.id, confirmed])
    count = db.fetch_one('select count(*) as n from public.attendance '
                         'where session_id = %s and confirmed', [pk])['n']
    return Response({'confirmed': confirmed, 'confirmed_count': count})


ANALYTICS_SQL = """
select g.id as group_id, g.name,
       count(distinct s.id) as sessions,
       count(a.user_id) filter (where a.confirmed) as confirmed
from public.groups g
left join public.sessions s on s.group_id = g.id
left join public.attendance a on a.session_id = s.id
where g.leader_id = %s
   or exists (select 1 from public.members m where m.group_id = g.id and m.user_id = %s)
group by g.id, g.name
order by g.name
"""


@api_view(['GET'])
def attendance_analytics(request):
    return Response(db.fetch_all(ANALYTICS_SQL, [request.user.id, request.user.id]))


@api_view(['GET'])
def leader_overview(request):
    user = request.user
    groups = db.fetch_all('select id, name from public.groups where leader_id = %s order by id', [user.id])
    out = []
    for g in groups:
        members = db.fetch_all(
            'select m.user_id, p.full_name from public.members m '
            'left join public.profiles p on p.id = m.user_id where m.group_id = %s', [g['id']])
        sessions = db.fetch_all(
            'select id, topic, session_time from public.sessions where group_id = %s order by session_time', [g['id']])
        confirmed = db.fetch_all(
            'select a.session_id, a.user_id from public.attendance a '
            'join public.sessions s on s.id = a.session_id where s.group_id = %s and a.confirmed', [g['id']])
        by_session = {}
        for c in confirmed:
            by_session.setdefault(c['session_id'], []).append(str(c['user_id']))
        out.append({
            'id': g['id'],
            'name': g['name'],
            'members': [{'user_id': str(m['user_id']), 'name': m['full_name'],
                         'is_you': str(m['user_id']) == str(user.id)} for m in members],
            'sessions': [{'id': s['id'], 'topic': s['topic'], 'session_time': s['session_time'],
                          'confirmed_user_ids': by_session.get(s['id'], [])} for s in sessions],
        })
    return Response({'groups': out})
from unittest.mock import patch

from rest_framework.test import APIClient, APISimpleTestCase

from .auth import SupabaseUser

LEADER = '11111111-1111-1111-1111-111111111111'
MEMBER = '22222222-2222-2222-2222-222222222222'
GROUP = {'id': 1, 'name': 'Math Warriors', 'leader_id': LEADER}
URL = '/api/groups/1/sessions/'
PAYLOAD = {'topic': 'Calculus revision', 'session_time': '2026-12-01T10:00:00Z'}


def client_as(user_id, role):
    client = APIClient()
    client.force_authenticate(user=SupabaseUser(user_id, 'test@example.com', role))
    return client


class ScheduleSessionTests(APISimpleTestCase):
    """The database is mocked, so these tests never touch Supabase."""

    @patch('api.db.fetch_one')
    def test_leader_can_schedule_session(self, fetch_one):  # success
        fetch_one.side_effect = [GROUP, {'id': 5, 'group_id': 1, **PAYLOAD}]
        r = client_as(LEADER, 'leader').post(URL, PAYLOAD, format='json')
        self.assertEqual(r.status_code, 201)
        self.assertEqual(r.data['topic'], 'Calculus revision')

    @patch('api.db.fetch_one')
    def test_empty_topic_returns_400(self, fetch_one):  # bad input
        fetch_one.return_value = GROUP
        r = client_as(LEADER, 'leader').post(URL, {'topic': '', 'session_time': PAYLOAD['session_time']}, format='json')
        self.assertEqual(r.status_code, 400)

    @patch('api.db.fetch_one')
    def test_member_cannot_schedule_session(self, fetch_one):  # wrong role
        fetch_one.return_value = GROUP
        r = client_as(MEMBER, 'member').post(URL, PAYLOAD, format='json')
        self.assertEqual(r.status_code, 403)
        self.assertEqual(r.data['detail'], 'Only the group leader can schedule sessions.')
        fetch_one.assert_called_once()  # only the group lookup ran: nothing was inserted

    @patch('api.db.fetch_one')
    def test_missing_group_returns_404(self, fetch_one):  # missing record
        fetch_one.return_value = None
        r = client_as(LEADER, 'leader').post('/api/groups/999/sessions/', PAYLOAD, format='json')
        self.assertEqual(r.status_code, 404)

    def test_no_token_returns_401(self):  # not logged in
        r = APIClient().post(URL, PAYLOAD, format='json')
        self.assertEqual(r.status_code, 401)

import os

import requests
from rest_framework.authentication import BaseAuthentication
from rest_framework.exceptions import AuthenticationFailed

from . import db


class SupabaseUser:
    is_authenticated = True

    def __init__(self, id, email, role):
        self.id, self.email, self.role = str(id), email, role


class SupabaseAuthentication(BaseAuthentication):
    """Ask Supabase who owns the token, then read the role from our profiles table."""

    def authenticate_header(self, request):
        return 'Bearer'

    def authenticate(self, request):
        header = request.headers.get('Authorization', '')
        if not header.startswith('Bearer '):
            return None
        token = header[7:]
        try:
            r = requests.get(
                f"{os.environ['SUPABASE_URL']}/auth/v1/user",
                headers={'Authorization': f'Bearer {token}',
                         'apikey': os.environ['SUPABASE_ANON_KEY']},
                timeout=10,
            )
        except requests.RequestException:
            raise AuthenticationFailed('Could not reach the login service')
        if r.status_code != 200:
            raise AuthenticationFailed('Invalid or expired token')
        data = r.json()
        row = db.fetch_one('select role from public.profiles where id = %s', [data['id']])
        role = row['role'] if row else 'member'
        return (SupabaseUser(data['id'], data.get('email'), role), token)


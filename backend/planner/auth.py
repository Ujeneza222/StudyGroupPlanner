import jwt
from jwt import PyJWKClient
from django.conf import settings
from rest_framework.authentication import BaseAuthentication
from rest_framework.exceptions import AuthenticationFailed


class SupabaseUser:
    is_authenticated = True

    def __init__(self, user_id, email, role):
        self.id = user_id
        self.email = email
        self.role = role


_jwks_client = PyJWKClient(settings.SUPABASE_URL + "/auth/v1/.well-known/jwks.json")


class SupabaseAuthentication(BaseAuthentication):
    def authenticate_header(self, request):
        return 'Bearer'

    def authenticate(self, request):
        header = request.headers.get("Authorization", "")
        if not header.startswith("Bearer "):
            return None
        token = header.split(" ", 1)[1]
        try:
            signing_key = _jwks_client.get_signing_key_from_jwt(token)
            payload = jwt.decode(
                token,
                signing_key.key,
                algorithms=["ES256", "RS256"],
                audience="authenticated",
            )
        except Exception:
            raise AuthenticationFailed("Invalid or expired token")
        role = (payload.get("app_metadata") or {}).get("role")
        return (SupabaseUser(payload["sub"], payload.get("email"), role), None)


import getpass, json, sys
import requests

SUPABASE = "https://katzngcpglywyduevvmm.supabase.co"
KEY = input("Supabase publishable key: ").strip()
email = input("Email: ").strip()
password = getpass.getpass("Password: ")

r = requests.post(
    SUPABASE + "/auth/v1/token?grant_type=password",
    headers={"apikey": KEY, "Content-Type": "application/json"},
    json={"email": email, "password": password},
)
if r.status_code != 200:
    print("Login failed:", r.text)
    sys.exit(1)

token = r.json()["access_token"]
api = "http://127.0.0.1:8000/api"
h = {"Authorization": "Bearer " + token}

print("\n1) GET groups")
x = requests.get(api + "/groups/", headers=h)
print(x.status_code, x.text[:200])

print("\n2) POST schedule a session in group 4 (Math Revision)")
x = requests.post(
    api + "/groups/4/sessions/",
    headers=h,
    json={"topic": "Break-it test", "session_time": "2026-12-05T16:00:00Z"},
)
print(x.status_code, x.text)

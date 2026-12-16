# Break it on purpose: member tries to schedule a session

Request: POST /api/groups/4/sessions/ with a member's access token
Body: {"topic": "Break-it test", "session_time": "2026-12-05T16:00:00Z"}

Server response: 403
{"error": "Only the leader of this group can schedule sessions."}

Why 403 and not 401: the token is valid (the server knows who the user is),
but the role is "member", so the action is not allowed.

Why the server must enforce it: I sent this request with a script, with no
browser and no buttons. Hiding the "Schedule session" button in Next.js would
not have stopped it. Only the server check did.
@'
from django.urls import path
from . import views

urlpatterns = [
    path("groups/", views.GroupList.as_view()),
    path("groups/<int:pk>/", views.GroupDetail.as_view()),
    path("groups/<int:pk>/sessions/", views.SessionList.as_view()),
    path("groups/<int:pk>/join/", views.JoinGroup.as_view()),
    path("sessions/<int:pk>/confirm/", views.ConfirmAttendance.as_view()),
    path("analytics/attendance/", views.AttendanceAnalytics.as_view()),
]
'@ | Set-Content -Path planner\urls.py -Encoding utf8
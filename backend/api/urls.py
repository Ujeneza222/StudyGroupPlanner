from django.urls import path

from . import views

urlpatterns = [
    path('me/', views.me),
    path('groups/', views.groups),
    path('groups/<int:pk>/', views.group_detail),
    path('groups/<int:pk>/join/', views.join_group),
    path('groups/<int:pk>/sessions/', views.group_sessions),
    path('sessions/<int:pk>/', views.session_detail),
    path('sessions/<int:pk>/attendance/', views.confirm_attendance),
    path('leader/overview/', views.leader_overview),
    path('analytics/attendance/', views.attendance_analytics),
]

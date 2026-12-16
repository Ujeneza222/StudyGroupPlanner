from django.db import models


class Group(models.Model):
    name = models.TextField()
    leader_id = models.UUIDField()

    class Meta:
        managed = False
        db_table = 'groups'


class Session(models.Model):
    group = models.ForeignKey(Group, on_delete=models.CASCADE, db_column='group_id')
    session_time = models.DateTimeField()
    topic = models.TextField()

    class Meta:
        managed = False
        db_table = 'sessions'


class Member(models.Model):
    group = models.ForeignKey(Group, on_delete=models.CASCADE, db_column='group_id')
    user_id = models.UUIDField()
    confirmed = models.BooleanField(default=False)

    class Meta:
        managed = False
        db_table = 'members'
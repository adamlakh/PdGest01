from tortoise import Tortoise, fields, models
from tortoise.contrib.fastapi import register_tortoise

class User(models.Model):
    id = fields.IntField(pk=True)
    username = fields.CharField(max_length=50, unique=True)
    firstname = fields.CharField(max_length=50)
    lastname = fields.CharField(max_length=50)
    email = fields.CharField(max_length=100, unique=True)
    password = fields.CharField(max_length=100)
    isadmin = fields.BooleanField(default = False)


class Settings(models.Model):
    id = fields.IntField(pk=True)
    user = fields.ForeignKeyField("models.User", related_name="settings", on_delete=fields.CASCADE)
    datanames = fields.TextField()
    sliderrange = fields.JSONField()
    machineID = fields.IntField()


class Anomaly(models.Model):
    id = fields.IntField(pk=True)
    date = fields.DatetimeField()
    component = fields.CharField(max_length=100)
    status = fields.CharField(max_length=100)
    count = fields.IntField(default=0)
    machineID = fields.IntField()

DATABASE_URL = "sqlite://db.sqlite3"

async def init_db():
    await Tortoise.init(
        db_url=DATABASE_URL,
        modules={"models": ["db"]},
    )
    await Tortoise.generate_schemas()

def register_db(app):
    register_tortoise(
        app,
        db_url=DATABASE_URL,
        modules={"models": ["db"]},
        generate_schemas=True,
        add_exception_handlers=True,
    )
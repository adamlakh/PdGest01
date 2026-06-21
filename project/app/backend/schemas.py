from pydantic import BaseModel
from typing import List

class UserSchema(BaseModel):
    username: str
    firstname: str
    lastname: str
    email: str
    password: str
    isadmin:bool = False

class LoginSchema(BaseModel):
    username: str
    password: str

class Settingsschema(BaseModel):
    sliderrange: List[int]
    datanames: str
    machineID: int

class Anomalyschema(BaseModel):
    date: str
    component: str
    machineID: int
    status: str
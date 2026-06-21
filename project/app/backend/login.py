from passlib.context import CryptContext
from fastapi import HTTPException, Request
from db import User
from jose import JWTError, jwt
from fastapi_login import LoginManager


login_manager = LoginManager("secretkey", '/signin', use_cookie=True, cookie_name="auth_cookie")

#hashing
SECRET_KEY = "secretkey"
pwd_context = CryptContext(schemes=["bcrypt"], deprecated="auto")

def hash_password(password: str) -> str:
    return pwd_context.hash(password)

def verify_password(plain_password: str, hashed_password: str) -> bool:
    return pwd_context.verify(plain_password, hashed_password)


async def get_current_user(request: Request) -> User:
    token = request.cookies.get("auth_cookie")
    if not token:
        raise HTTPException(status_code=401, detail="Not authenticated")
    try:
        payload = jwt.decode(token, SECRET_KEY, algorithms=["HS256"])
        user_id = int(payload.get("sub"))
    except JWTError:
        raise HTTPException(status_code=401, detail="Invalid authentication token")

    user = await User.get_or_none(id=user_id)
    if not user:
        raise HTTPException(status_code=401, detail="User not found")

    return user

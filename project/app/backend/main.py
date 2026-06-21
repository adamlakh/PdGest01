from fastapi import FastAPI, APIRouter, Request, HTTPException, Body, Depends, UploadFile
from fastapi.staticfiles import StaticFiles
from fastapi.responses import HTMLResponse, JSONResponse, RedirectResponse
from fastapi.templating import Jinja2Templates
import uvicorn, os, shutil
from services import load_data, filter_data_by_id, process_anomalies, set_recent_anomalies, load_json_anomalies, read_new_lines, get_dataset_configuration
from login import hash_password, verify_password, get_current_user, login_manager
from schemas import UserSchema, LoginSchema, Settingsschema, Anomalyschema
from db import User, Settings, Anomaly, register_db
from tortoise.exceptions import IntegrityError
from datetime import datetime, timezone
import asyncio

router = APIRouter()
templates = Jinja2Templates(directory="project/app/frontend")

#data global variables
dataset_folder_path = "project/app/backend/data/"
config_folder_path = "project/app/backend/data/"
real_time_folder_oath = "project/app/backend/data/"

dataset_path = "project/app/backend/data/dataset.xlsx"
real_time_file = "project/app/backend/data/real_time.xlsx"
config_path = "project/app/backend/data/config.txt"

data = load_data(dataset_path)
data_dict = data[0]
machineIDs = data[1]

app = FastAPI()
register_db(app)

'''
this code was started for the real_time timer
async def hourly_check():
    while True:
        print(f"Updating backend data at {datetime.utcnow().isoformat()}")
        await my_function()
        await asyncio.sleep(3600)

# Start background task when FastAPI starts
async def start_scheduler():
    asyncio.create_task(my_function())

# Run the background task separately
asyncio.create_task(start_scheduler())
'''

#for images
app.mount("/static", StaticFiles(directory="project/app/frontend/static"), name="static")
#for js files
app.mount("/js", StaticFiles(directory="project/app/frontend/js"), name="js")

@app.get("/charts", response_class=HTMLResponse)
async def home_page(request: Request):
    return templates.TemplateResponse("charts.html", context={'request': request})


@app.get("/data", response_class=HTMLResponse)
async def about(request: Request):
    return templates.TemplateResponse("data.html", context={'request': request})


@app.get("/alerts", response_class=HTMLResponse)
async def home_page(request: Request):
    return templates.TemplateResponse("alerts.html", context={'request': request})


@app.get("/machineIDs")
async def get_machineIDs():
    return {"machineIDs": machineIDs}


@app.post("/dataset/{selectedID}")
async def get_dataset(request: Request, selectedID : int):
    global data_dict
    global machineIDs
    if not os.path.isfile(dataset_path) or not os.path.isfile(config_path):
        return {"dataset":{}, "anomalies":{}, "config": {}}

    info = await request.json()
    username = info.get("username")
    if username:
        user = await User.get_or_none(username = username)
        settings = await Settings.get_or_none(user = user)
        machineID = settings.machineID if settings else machineIDs[0]
    else:
        if len(machineIDs) > 0:
            machineID = machineIDs[0]
        else :
            machineID = 1
    config = get_dataset_configuration(config_path)
    anomalies = await process_anomalies(machineID, data_dict, config)
    filtered_data = filter_data_by_id(data_dict, machineID)
    if not any(filtered_data.values()):
        raise HTTPException(status_code=404, detail="No data found for the given machineID")
    return {"dataset": filtered_data, "anomalies": anomalies, "config": config}


@router.post("/register", response_class=HTMLResponse)
async def register_user(request: Request, user: UserSchema = Body(...)):
    hashedpassword = hash_password(user.password)
    try:
        new_user = await User.create(
            username=user.username,
            firstname=user.firstname,
            lastname=user.lastname,
            email=user.email,
            password=hashedpassword,
            isadmin=True
        )
        access_token = login_manager.create_access_token(data={'sub': str(new_user.id)})
        
        response = RedirectResponse(url="/charts", status_code = 303)
        response.set_cookie(key = "auth_cookie", value= access_token, httponly = True, secure = True)
        return response
    except IntegrityError:
        raise HTTPException(status_code=400, detail="Username or email already taken")


@router.post("/login", response_class=HTMLResponse)
async def login(request: Request, loggeduser: LoginSchema = Body(...)):
    user = await User.get_or_none(username = loggeduser.username)

    if user is None or not verify_password(loggeduser.password, user.password):
        raise HTTPException(status_code=401, detail="incorrect username or password")

    access_token = login_manager.create_access_token(data={'sub': str(user.id)})

    response = RedirectResponse(url="/charts", status_code = 303)
    response.set_cookie(key = "auth_cookie", value = access_token, httponly= True, secure = True)

    return response


@login_manager.user_loader()
async def load_user(user_id: str):
    return await User.get_or_none(id=user_id)


@app.get("/auth-status")
async def auth_status(user=Depends(login_manager.optional)):
    if user:
        return {"auth": True, "username": user.username, "isadmin": user.isadmin}
    return {"auth": False}


@router.post("/logout")
async def logout():
    response = RedirectResponse(url = "/charts", status_code = 303)
    response.delete_cookie("auth_cookie")
    return response


@router.post("/save-settings")
async def save_user_settings(request: Request, saved_settings: Settingsschema = Body(...)):
    user = await get_current_user(request)

    if not user:
        raise HTTPException(status_code=401, detail="User not logged in")

    settings, created = await Settings.get_or_create(user = user , defaults =
    {
        "datanames": saved_settings.datanames,
        "sliderrange": saved_settings.sliderrange,
        "machineID": saved_settings.machineID
    })
    if not created:
        settings.datanames = saved_settings.datanames
        settings.sliderrange = saved_settings.sliderrange
        settings.machineID = saved_settings.machineID
        await settings.save()

    return JSONResponse(content={"message": "Settings saved successfully"})


@router.get("/get-settings", response_class=JSONResponse)
async def get_user_settings(request: Request):
    user = await get_current_user(request)
    if not user:
        raise HTTPException(status_code=401, detail="User not logged in")

    settings = await Settings.get_or_none(user=user)

    if not settings:
        return JSONResponse(content={})

    return JSONResponse(content={"datanames": settings.datanames, "sliderrange": settings.sliderrange, "machineID": settings.machineID})


@router.post("/alerts/validate")
async def validate_anomaly(request: Request, anomaly: Anomalyschema = Body(...)):
    user = await get_current_user(request)
    if not user:
        raise HTTPException(status_code=401, detail="User not logged in")

    if not user.isadmin:
        raise HTTPException(status_code = 403, detail= "User with no permission")
    
    assert anomaly, "anomaly is incorrect"
    assert anomaly.date, "problem with anomaly.date is missing"
    assert anomaly.component, "problem with anomaly.component is missing"
    assert anomaly.machineID, "problem with anomaly.machine ID is missing"

    new_anomaly = await Anomaly.get_or_none(
        date=datetime.strptime(anomaly.date, "%Y-%m-%d %H:%M:%S").replace(tzinfo=timezone.utc),
        component=anomaly.component,
        machineID=anomaly.machineID
    )
    if not new_anomaly:
        raise HTTPException(status_code=404, detail="Anomaly does not exist")
    
    new_anomaly.status = anomaly.status
    assert new_anomaly is not None, " anomaly is none, not possible"
    await new_anomaly.save()
    anomalies = await load_json_anomalies(anomaly.machineID)

    anomalies = await set_recent_anomalies(new_anomaly, anomalies, anomaly.status)
    return {"message": "Anomaly validated successfully"}


@router.post("/submit-files")
async def submit_files(request: Request, config : UploadFile, dataset: UploadFile):
    global data, data_dict, machineIDs
    user = await get_current_user(request)
    if not user:
        raise HTTPException(status_code=401, detail="User not logged in")

    if not user.isadmin:
        raise HTTPException(status_code = 403, detail= "User with no permission")
    
    if not config or not dataset:
        raise HTTPException(status_code=404, detail="There is an issue with the config or the dataset")
    
    config_filename = "config.txt"
    dataset_filename = "dataset.xlsx"

    assert os.path.isdir(config_folder_path), f"Config folder path does not exist: {config_folder_path}"
    assert os.path.isdir(dataset_folder_path), f"Dataset folder path does not exist: {dataset_folder_path}"

    config_path = os.path.join(config_folder_path, config_filename)
    dataset_path = os.path.join(dataset_folder_path, dataset_filename)

    with open(config_path, "wb") as buffer:
        shutil.copyfileobj(config.file, buffer)

    with open(dataset_path, "wb") as buffer:
        shutil.copyfileobj(dataset.file, buffer)

    await Anomaly.all().delete()
    await Settings.all().delete()
    
    data = load_data(dataset_path)
    data_dict = data[0]
    machineIDs = data[1]

    return {"message": "files uploaded successfully"}


app.include_router(router)

if __name__ == "__main__":
    uvicorn.run(app, host="127.0.0.1", port=8000)

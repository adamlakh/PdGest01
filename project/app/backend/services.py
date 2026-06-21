import pandas as pd
import os
from db import Anomaly
from typing import Dict, List, Union
from datetime import timedelta, datetime, timezone

'''
laods the data from the excel path

@param
file_path : the location fo the excel file

@return a list of 2 elements one is the data as the wanted dictionnary format and the second a list of all the unique ids

@raise FileNotFoundError: If the file at file_path does not exist.
       ValueError: If the required 'machineID' column is missing from the Excel file.
'''
def load_data(file_path: str) -> List[Union[Dict[str, List[Union[int, float, str]]], List[str]]]:
    if not os.path.isfile(file_path):
        return [{}, []]

    if not file_path.endswith('.xlsx'):
        raise ValueError(f"File {file_path} is not an .xlsx file")

    df = pd.read_excel(file_path)

    # Assert required column presence
    assert 'machineID' in df.columns, "Expected 'machineID' column not found in the Excel file."

    unique_ids = df["machineID"].unique().tolist()
    return [df.to_dict(orient='list'), unique_ids]

'''
reads the new excel data from the new file in should be called in real time every hour
@param
file_path : the location fo the excel file
data_dict : a list of 2 elements one is the data as the wanted dictionnary format and the second a list of all the unique ids

@return a list of 2 elements one is the data as the wanted dictionnary format and the second a list of all the unique ids
'''
async def read_new_lines(file_path: str, data_dict: Dict[str, List[Union[int, float, str]]]) -> Dict[str, List[Union[int, float, str]]]:
    assert os.path.isfile(file_path), f"File {file_path} not found."
    assert file_path.endswith('.xlsx'), f"File {file_path} is not an Excel file."

    df = pd.read_excel(file_path).to_dict(orient="list")
    fail_comps = [f"fail_comp{i}" for i in range(5)]
    row_nb = len(next(iter(df.values())))
    assert row_nb >= 0, "number of liens in the excel must be positif"

    for index in range(row_nb):
        for fail_comp in fail_comps:
            if fail_comp in df:
                value = df[fail_comp][index]
                if value == 0:
                    anomalies = await Anomaly.filter(
                        component=fail_comp,
                        status = "waiting validation",
                        machineID=df["machineID"][index]
                    )
                    for anomaly in anomalies:
                        anomaly.status = "ignored"
                        await anomaly.save()
    #adding the lines normally to the old one
    for key, values in df.items():
        if key in data_dict:
            data_dict[key].extend(values)
        else:
            data_dict[key] = values

    return data_dict

'''
takes the data_dict and a machineID and filters the data_dict to only the ones with the machineID

@param
data_dict : the full data of the whole excel
machineID : the wanted machine id

returns filtered_data which is the data with only the machine id corresponding to the machineID as a dictionnary
'''
def filter_data_by_id(data_dict : Dict, machineID : int) -> Dict:
    assert isinstance(data_dict, dict), "data_dict isnt a dictionnary"
    assert all(isinstance(key, str) for key in data_dict.keys()), "all keys of the dictionnary must be of str instance"
    assert all(isinstance(value, list) for value in data_dict.values()), "every value in the dictionnary must be a list"
    assert 'machineID' in data_dict, "'machineID' key is missing in data_dict."
    assert (type(machineID) == int), "machineID must be of int type"
    
    filtered_dict = {}
    for key, values in data_dict.items():
        filtered_dict[key] = []
        for i in range(len(values)):
            if data_dict['machineID'][i] == machineID:
                filtered_dict[key].append(values[i])

    if filtered_dict:
        assert len(filtered_dict['machineID']) > 0, "No data found for the given machineID."

    return filtered_dict


#this class is needed to interact with the databse of Anomaly type
class Anomalydata:
    def __init__(self, component, date, count, status, machineID):
        self.component = component
        self.date = date
        self.count = count
        self.status = status
        self.machineID = machineID

'''
takes the anomaly object and saves it in the database

@param 
anomaly : nomaly object
'''
async def save_anomaly_in_db(anomaly: Anomalydata):
    assert isinstance(anomaly, Anomalydata),"anomaly is not an Anomalydata instance"
    dbanomaly = await Anomaly.get_or_none(
        component=anomaly.component,
        date=datetime.strptime(anomaly.date, "%Y-%m-%d %H:%M:%S").replace(tzinfo=timezone.utc),
        machineID = anomaly.machineID
    )
    if dbanomaly:
        if dbanomaly.status == "waiting validation":
            dbanomaly.status = anomaly.status
            await dbanomaly.save()
    else:
        await Anomaly.create(
            component=anomaly.component,
            date=anomaly.date,
            count=anomaly.count,
            status=anomaly.status,
            machineID = anomaly.machineID
        )


'''
verifies if the anomaly is already in the dictionnary anomalies which means if it has already been read

@param
anomaly : nomaly object
anomalies : anomalies dictinnary containing anomalies

@return if the anomaly is present in the dictionnary
'''
def anomaly_exists_in_dict(anomaly: Anomalydata, anomalies: dict[str, list[Anomaly]]) -> bool:
    assert isinstance(anomaly, Anomalydata),"anomaly is not an Anomaly instance"
    assert isinstance(anomalies, dict),"anomalies is not a of dict type"
    assert all(isinstance(key, str) for key in anomalies.keys()), "an 'anomalies' key is not of str instance"
    assert all(isinstance(value, list) for value in anomalies.values()), "an 'anomalies' value is not a list"

    if anomaly.component not in anomalies:
        return False

    for existing_anomaly in anomalies[anomaly.component]:
        if (anomaly.date == existing_anomaly.date and anomaly.component == existing_anomaly.component and anomaly.machineID == existing_anomaly.machineID):
            return True
    return False


'''
adds an anomaly to the anomalies dictionnary and to the database

@param
anomaly : nomaly object
anomalies : anomalies dictinnary containing anomalies

@return anomalies, the dictionnary after adding the anomaly to 
'''
async def add_anomaly(anomaly: Anomalydata, anomalies: dict[str, list[Anomaly]]) -> dict[str, list[Anomaly]]:
    assert isinstance(anomaly, Anomalydata),"anomaly is not an Anomalydata instance"
    assert isinstance(anomalies, dict),"anomalies is not a of dict type"
    assert all(isinstance(key, str) for key in anomalies.keys()), "an 'anomalies' key is not of str instance"
    assert all(isinstance(value, list) for value in anomalies.values()), "an 'anomalies' value is not a list"


    if anomaly_exists_in_dict(anomaly, anomalies):
        return anomalies
    
    if anomaly.component not in anomalies:
        anomalies[anomaly.component] = []
    else:
        assert anomaly.status in ["waiting validation", "ignored", "validated"], "'anomaly.status' is not valid"

        for current_anomaly in anomalies.get(anomaly.component, []):
            if isinstance(anomaly.date, str):
                anomaly_date = datetime.strptime(anomaly.date, "%Y-%m-%d %H:%M:%S")
            else:
                anomaly_date = anomaly.date

            if isinstance(current_anomaly.date, str):
                current_anomaly_date = datetime.strptime(current_anomaly.date, "%Y-%m-%d %H:%M:%S")
            else:
                current_anomaly_date = current_anomaly.date

            time_diff = abs(anomaly_date - current_anomaly_date)
            
            if time_diff <= timedelta(hours=3) and current_anomaly.machineID == anomaly.machineID:
                if current_anomaly.count < 7:
                    if current_anomaly.status == "validated":
                        anomaly.count = current_anomaly.count + 1
                        anomaly.status = "validated"
                        anomalies[anomaly.component].append(anomaly)

                        await save_anomaly_in_db(anomaly)

                        return anomalies

                    if current_anomaly.status == "waiting validation":
                        anomaly.count = current_anomaly.count + 1
                        anomaly.status = "waiting validation"
                        anomalies[anomaly.component].append(anomaly)

                        await save_anomaly_in_db(anomaly)

                        return anomalies

                    if current_anomaly.status == "ignored":
                        anomaly.count = current_anomaly.count + 1
                        anomaly.status = "ignored"
                        anomalies[anomaly.component].append(anomaly)

                        await save_anomaly_in_db(anomaly)

                        return anomalies

                elif current_anomaly.count == 7:
                    if current_anomaly.status == "waiting validation":
                        anomaly.count = 8
                        anomaly.status = "waiting validation"
                        anomalies[anomaly.component].append(anomaly)
                        anomalies = await set_recent_anomalies(anomaly, anomalies, "waiting validation")

                        await save_anomaly_in_db(anomaly)

                        return anomalies

                    if current_anomaly.status == "validated":
                        anomaly.count = 8
                        anomaly.status = "validated"
                        anomalies[anomaly.component].append(anomaly)

                        await save_anomaly_in_db(anomaly)

                        return anomalies

    anomaly.count = 1
    anomaly.status = "waiting validation"
    anomalies[anomaly.component].append(anomaly)

    await save_anomaly_in_db(anomaly)

    return anomalies


'''
sets all 7 previous linked anomalies to the corresponding status (the ones where the date difference is less than 21 hours)

@param 
anomaly : nomaly object
anomalies : anomalies dictinnary containing anomalies

@return the new anomalies
'''
async def set_recent_anomalies(anomaly : Anomalydata, anomalies : dict[str, list[Anomaly]], status : str):
    assert (isinstance(anomaly, Anomalydata) or isinstance(anomaly, Anomaly)),"anomaly is not an Anomalydata instance"
    assert isinstance(anomalies, dict),"anomalies is not a of dict type"
    assert all(isinstance(key, str) for key in anomalies.keys()), "an 'anomalies' key is not of str instance"
    assert all(isinstance(value, list) for value in anomalies.values()), "an 'anomalies' value is not a list"
    assert isinstance(status, str), "'status' is not a string"

    if anomaly.component in anomalies:
        for prev in (anomalies[anomaly.component]):
            if isinstance(prev.date, str):
                prev_anomaly_date = datetime.strptime(prev.date, "%Y-%m-%d %H:%M:%S").replace(tzinfo=timezone.utc)
            else:
                prev_anomaly_date = prev.date.astimezone(timezone.utc)

            if isinstance(anomaly.date, str):
                current_anomaly_date = datetime.strptime(anomaly.date, "%Y-%m-%d %H:%M:%S").replace(tzinfo=timezone.utc)
            else:
                current_anomaly_date = anomaly.date.astimezone(timezone.utc)

            time_diff = abs(current_anomaly_date - prev_anomaly_date)
            
            if prev_anomaly_date < current_anomaly_date and time_diff <= timedelta(hours=24) and prev.count < anomaly.count and prev.status == "waiting validation":
                prev.status = status
                prev_anomaly_date = prev_anomaly_date.replace(tzinfo=timezone.utc)

                dbanomaly = await Anomaly.filter(component=prev.component, date=prev_anomaly_date).first()

                if dbanomaly:
                    dbanomaly.status = status
                    await dbanomaly.save()

    return anomalies


''' 
processes the data_dict and takes each anomaly then adds it to the anomalies dict and to the database

@param
machineID : the corresponding id machine
data_dict : the full data of the whole excel
anomalies : anomalies dictinnary containing anomalies

@return anomalies after adding the found anomalies
'''
async def process_anomalies(machineID: int, data_dict: dict, config: dict):
    assert (type(machineID) == int), "'machineID, is not an int"
    assert isinstance(data_dict, dict), "data_dict isnt a dictionnary"
    assert all(isinstance(key, str) for key in data_dict.keys()), "all keys of the dictionnary must be of str instance"
    assert all(isinstance(value, list) for value in data_dict.values()), "every value in the dictionnary must be a list"
    if len(config) == 0:
        return
    if len(config["anomalies_cols"]) == 0:
        return
    filtered_data = filter_data_by_id(data_dict, machineID)
    anomalies = await load_json_anomalies(machineID)
    datetime_list = []
    
    assert isinstance(anomalies, dict),"anomalies is not a of dict type"
    assert all(isinstance(key, str) for key in anomalies.keys()), "an 'anomalies' key is not of str instance"
    assert all(isinstance(value, list) for value in anomalies.values()), "an 'anomalies' value is not a list"

    for key in filtered_data:
        if key.startswith("datetime"):
            datetime_list = filtered_data[key]
    
    for key in filtered_data:
        if key.startswith("fail_comp"):
            for index in range(len(filtered_data[key])):
                if filtered_data[key][index] != 0:
                    anomaly = Anomalydata(
                        component=f"fail_comp{filtered_data[key][index]}",
                        date=datetime_list[index],
                        count=1,
                        status="waiting validation",
                        machineID = machineID
                    )
                    anomalies = await add_anomaly(anomaly, anomalies)
    return anomalies


'''
verifies the database to verify if any anomalies are already present if so it loads them to a json file
@param
machineID : the corresponding id machine

@return anomalies after adding the found anomalies
'''
async def load_json_anomalies(machineID: int) -> dict[str, list[Anomaly]]:
    assert (type(machineID) == int), "'machineID, is not an int"
    
    anomalies = {}
    db_anomalies = await Anomaly.filter(machineID=machineID).all()
    
    for db_anomaly in db_anomalies:
        if db_anomaly.component not in anomalies:
            anomalies[db_anomaly.component] = []

        naive_date = db_anomaly.date.replace(tzinfo=None).strftime("%Y-%m-%d %H:%M:%S")

        anomaly = Anomalydata(
            component=db_anomaly.component,
            date=naive_date,
            count=db_anomaly.count,
            status=db_anomaly.status,
            machineID=db_anomaly.machineID
        )
        anomalies[db_anomaly.component].append(anomaly)
    return anomalies


'''
laods the data parameters from the txt

@param file_path : the location fo the txt file

@return a dict comtaining the parameter

'''
def get_dataset_configuration(file_path : str) -> dict:
    assert isinstance(file_path, str), "file_path must be a string"
    assert file_path.lower().endswith('.txt'), "config file must end with .txt"
    data = {}
    if not os.path.isfile(file_path):
        return data
    reading = False

    with open(file_path, "r") as file:
        for line in file:
            line = line.strip()

            if line.startswith("}"):
                reading = False
                break

            if line.startswith("{"):
                reading =  True
                continue

            if reading and "=" in line:
                key, value = line.split('=', 1)
                key = key.strip()
                value = value.strip()
                value = value[:-1]

                if value.startswith("[") and value.endswith("]"):
                    value = value[1:-1]
                    items = [item.strip() for item in value.split(",") if item.strip()]

                    data[key] = items
                else:
                    data[key] = value

    return data
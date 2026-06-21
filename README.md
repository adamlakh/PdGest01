# PdGest - Predictive Maintenance Dashboard

This was my first real software engineering project at university (Bachelor's, INFOB318), built for a real client over a full semester. It's a full-stack web app (FastAPI + JS/d3.js) for visualizing real-time industrial data and flagging anomalies for predictive maintenance.

Acronyme: 
Titre: PDGEST01
Client(s) : Hubermont Antoine
Étudiant: Damlakhi Anas

# Project Description  
This project is a web application that visualizes real-time data. It reads an Excel dataset (`dataset.xlsx`) and generates visualizations based on the configuration written in `config.txt`.  
This project is used in predictive maintenance, providing various chart options, such as detecting potential anomalies after analyzing data from a third-party source. The website allows an admin to validate these anomalies for maintenance or ignore them.  

# Usage Guide  

This website has two roles: **Admin** and **Users**.  

### Users  
Users can access all pages and view the visualizations, but they have limited interaction. They can only interact with the charts and apply their own filters.  

### Admins  
Admins have the same access as users but can also configure the dataset to be displayed for everyone. To set up the dataset, they need an Excel file (`dataset.xlsx`) and a text file (`config.txt`).  

the text file must follow:
**The mandatory column is `"datetime"`.**  

If your dataset includes multiple machines, set `machineID = 1`. Otherwise, keep it at `0`. However, in your Excel file, you must have a `machineID` column with a default value (e.g., `1`).  

If your dataset contains anomaly data, specify them as `fail_compX`, where `X` goes from `0` to the total number of anomalies. If there are no anomalies, leave the list empty.  

If you have anomalies and want to display additional details in the dashboard, specify the desired columns in `wanted_anomalies_info`.  

Group anomaly-related data into categories and add the category names in `data_categories`.  
For example, if you have `voltmean3h`, `voltmean12h`, and `voltmean24h`, which belong to the same category, you should add `voltmean` to the categories.  
Even if you have only one item, you should still categorize it. 

The text file must follow this format:  
```
in this text file you will configure the options of your excel
-The mandatory column which is "datetime"
-You need to know if you are going to have multiple machines if so you need to 
type machineID = 1 if not keep it at 0 however in ur excel you must have a machineID column with the a default value (1 for exampl)
-For the anomalies in case u dont have any anomalies in ur excel u can leave it as an empty list
otherwise you need to name them as fail_compX. the X goes from 0 to the number anomalies you have
-In case you added anomalies and want to see more details for each anomaly in the dashboard you can add the columns you wihs to see in the wanted_anomalies_info 
-For each anomaly data mean you have you must regroup them in categories and add the name of the catergory in the data_categories
for example you have voltmean3h, voltmean12h and voltmean24h which are all under the same categorie so you will add voltmean to the categories.
in case you only have one item you can still add it to the categories.
{
machineID = 0,
anomalies_cols = [fail_comp0, fail_comp1, fail_comp2, fail_comp3, fail_comp4],
wanted_anomalies_info = [error1, error2, error3, error4, error5, comp1, comp2, comp3, comp4, model],
data_categories = [voltmean, rotatemean, pressuremean, vibrationmean, voltstd, rotatestd, pressurestd, vibrationstd],
other_cols = [age, model],
}
```

---

# Languages and technologies

Backend: Python, Fastapi, Jinja2 templating, Tortoise-ORM for the database with sqlite

Frontend: Javascript, html, css and d3.js for the visualisation aspects.

---

# Installation guide

This tutorial shows you how to run the project after cloning the reporsitory for linux and windows.


## **🔹 Linux (Ubuntu/Debian/Mint)**

### 1. Install Python & Virtual Environment Tools
Check if Python is installed:
```bash
python3 --version
```
If not installed, run:
```bash
sudo apt update && sudo apt install python3 python3-venv python3-pip -y
```

### 2. Navigate to  the project Folder
```bash
cd /path/2425_INFOB318_PdGest_01
```

### 3. Create a Virtual Environment
```bash
python3 -m venv venv
```
This creates a `venv` folder that contains an isolated environment.

### 4. Activate the Virtual Environment
```bash
source venv/bin/activate
```
You should see `(venv)` at the beginning of your terminal prompt.

### 5. Install Dependencies from `requirements.txt`
```bash
pip install -r requirements.txt
```

### 6. Deactivate the Virtual Environment
When finished, exit the virtual environment:
```bash
deactivate
```

### 7. launching the program
```bash
python3 project/app/backend/main.py
```
---

## **🔹 Windows (CMD/PowerShell)**

### 1. Install Python & Check Version
Ensure Python is installed:
```powershell
python --version
```
If not, download it from [python.org](https://www.python.org/downloads/) and install it.
Make sure to check **"Add Python to PATH"** during installation.

### 2. Navigate to the project Folder
```powershell
cd /path/2425_INFOB318_PdGest_01
```

### 3. Create a Virtual Environment
```powershell
python -m venv venv
```

### 4. Activate the Virtual Environment
- **For CMD:**
  ```cmd
  venv\Scripts\activate
  ```
- **For PowerShell:**
  ```powershell
  venv\Scripts\Activate.ps1
  ```

⚠️ If PowerShell gives an execution policy error, run:
```powershell
Set-ExecutionPolicy Unrestricted -Scope Process
```
Then try activating again.

### 5. Install Dependencies
```powershell
pip install -r requirements.txt
```

### 6. Deactivate the Virtual Environment
```powershell
deactivate
```

### 7. launching the program
```bash
python project/app/backend/main.py
```

---

Now you're ready 🚀


# Launching tests
for the backend tests (the python tests) you only need to launch the
```bash
2425_INFOB318_PdGest_01/project/app/backend/test_module.py
```

for the frontend tests ( the javascript tests) you will need
### 1. Install Node.js and npm
You need Node.js and npm (Node Package Manager) installed on the new machine. Check if they're installed:
```bash
node --version
npm --version
```
If they're not installed, download and install Node.js from https://nodejs.org/en.

### 2. Install Dependencies
Run the following command to install all required dependencies:
```bash
npm install 
```

### 3. Run Jest Tests
```bash
npm test
```

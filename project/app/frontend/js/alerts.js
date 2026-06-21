import { getjsondata, get_anomaly_data, correct_anomalies} from './services/dataservice.js';

async function main() {
    // Fetchimg JSON data
    const authstatus = await fetch("/auth-status", { credentials: "include" });
    const status = await authstatus.json();
    let machineID = localStorage.getItem("machineID") || 1;

    const fullinfo = await getjsondata(machineID, status);
    console.assert(Array.isArray(fullinfo), "fullinfo must be an array");
    console.assert(fullinfo.length === 4, 'expecting 4 items in the fullinfo list');

    const dataset = fullinfo[0];
    let datanames = fullinfo[1];
    const anomalies = fullinfo[2];
    let config = fullinfo[3];

    if (dataset.length > 0 && datanames.length > 0 && anomalies.length > 0){
    const anomalies_data = correct_anomalies(anomalies).flat();
    anomalies_data.sort((a, b) => new Date(b.date) - new Date(a.date));

    console.log(anomalies_data);
    const wanted_names = ['validation', 'Date', 'Component', 'Status', 'machineID'].concat(config.wanted_anomalies_info);
    initializedashboard(wanted_names, dataset, datanames, anomalies_data);}else {
        const messageDiv = document.querySelector('.popup-message');
        messageDiv.style.display = 'block';
    }
}

/** Initialize the dashboard table containing all the anomalies data
 * @param {Array<string>} wanted_names - The names to show in the table
 * @param {Array<Array<{ date: Date, value: number }>>} dataset - Data series array.
 * @param {Array<{name: string, visible: boolean}>} datanames - Data series names and visibility.
 * @param {Array<{ fail_comp: string, anomalies: Array<{ date: string, status: string }>}>} anomalies_data - Anomalies data array.
 */
async function initializedashboard(wanted_names, dataset, datanames, anomalies_data) {
    const body = document.querySelector("#anomalies-dashboard tbody");
    const Thead = document.querySelector("#anomalies-dashboard thead");

    Thead.innerHTML = "";
    body.innerHTML = "";
    const headerRow = document.createElement('tr');

    wanted_names.forEach(name => {
        const th = document.createElement('th');
        th.textContent = name;
        headerRow.appendChild(th);
    });

    Thead.appendChild(headerRow);

    const response = await fetch("/auth-status", { credentials: "include" });
    const status = await response.json();

    anomalies_data.forEach(anomaly => {
        const row = body.insertRow();

        const validation = row.insertCell();
        
        if (anomaly.status === "waiting validation") {
            if (status.auth && status.isadmin) {
                const validate_icon = document.createElement("span");
                validate_icon.classList.add("material-symbols-outlined", "validate-icon");
                validate_icon.textContent = "check_circle";

                validate_icon.addEventListener("click",event => {
                    event.preventDefault();
                    showvalidationmodal(anomaly);
                    document.getElementById("validate-button").onclick = async () => {
                        await validate_anomaly(anomaly);
                        document.getElementById("validate-modal").style.display = "none";
                    };
                });

                validation.appendChild(validate_icon);
            } else {
                validation.textContent = "Admin only";
                validation.style.color = "red";
            }
        } else {
            validation.textContent = "unavailable";
            validation.style.color = "gray";
        }

        const datecell = row.insertCell();
        const correct_form_data = new Date(anomaly.date);
        datecell.textContent = d3.timeFormat("%Y-%m-%d %H:%M")(correct_form_data);
        
        const componentcell = row.insertCell(); 
        componentcell.textContent = anomaly.component;
        
        const statuscell = row.insertCell();
        statuscell.textContent = anomaly.status;

        const anomaly_data = get_anomaly_data(correct_form_data.toISOString().slice(0, 19), anomaly.component, dataset, datanames);
        if (anomaly_data) {
            anomaly_data.forEach(dataentry => {
                if (wanted_names.includes(dataentry.dataname)) {
                    const valueCell = row.insertCell();
                    valueCell.textContent = dataentry.value;
                }
            });
        } else {
            wanted_names.forEach(() => {
                const emptycell = row.insertCell();
                emptycell.textContent = "No Data";
            });
        }
    });
}


/**
 * Displays the validation modal and fills in anomaly details.
 * @param {Object} anomaly - the anomaly data
 */
function showvalidationmodal(anomaly) {
    const validateModal = document.getElementById("validate-modal");
    console.assert(document.getElementById("machine-id"), '#machine-id does not exist');
    console.assert(document.getElementById("anomaly-date"), '#anomaly-date does not exist');
    console.assert(document.getElementById("component"), '#component does not exist');
    console.assert(document.getElementById("validation-options"), '#validation-options does not exist');
    console.assert(document.getElementById("validation-date"), '#validation-date does not exist');

    document.getElementById("machine-id").value = anomaly.machineID;
    document.getElementById("anomaly-date").value = new Date(anomaly.date);
    document.getElementById("component").value = anomaly.component;
    document.getElementById("validation-options").value = "validate";
    document.getElementById("validation-date").value = "";

    validateModal.style.display = "block";
}

document.addEventListener("DOMContentLoaded", () => {
    const validate_modal = document.getElementById("validate-modal");
    const closebtns = document.querySelectorAll(".close");

    closebtns.forEach(closebtn => {
        closebtn.addEventListener("click", () => {
            validate_modal.style.display = "none"
        })
    })
});

/**
 * Sends validation request for an anomaly to the backend.
 * @param {Object} anomaly - the anomaly data
 */
async function validate_anomaly(anomaly) {
    let anomaly_to_send = {
        date: anomaly.date,
        component: anomaly.component,
        machineID: anomaly.machineID,
        status: document.getElementById("validation-options").value
    }
    const response = await fetch("/alerts/validate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(anomaly_to_send),
        credentials: 'include'
    });
    if (!response.ok) {
        console.error("didnt manage to validate the function");
    }
}

main();
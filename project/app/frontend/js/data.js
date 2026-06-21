import { getjsondata} from './services/dataservice.js';

async function main() {
    // Fetchimg JSON data
    // Fetchimg JSON data
    const authstatus = await fetch("/auth-status", { credentials: "include" });
    const status = await authstatus.json();
    let machineID = localStorage.getItem("machineID") || 1;

    const fullinfo = await getjsondata(machineID, status);
    console.assert(fullinfo.length === 4, 'expecting 4 items in the fullinfo list');

    const dataset = fullinfo[0];
    let datanames = fullinfo[1];
    if (dataset.length > 0 && datanames.length > 0){
        drawdatatables(datanames, dataset);
    } else {
        const messageDiv = document.querySelector('.popup-message');
        messageDiv.style.display = 'block';
    }
    
}

async function drawdatatables(datanames, dataset) {
    const body = document.querySelector("#anomalies-dashboard tbody");
    const Thead = document.querySelector("#anomalies-dashboard thead");

    Thead.innerHTML = "";
    body.innerHTML = "";
    const headerRow = document.createElement('tr');
    const dh = document.createElement('th');
    dh.textContent = "Datetime"; 
    headerRow.appendChild(dh);

    datanames.forEach((data, index) => {
        const th = document.createElement('th');
        th.textContent = data.name;
        headerRow.appendChild(th);
    });

    Thead.appendChild(headerRow);

    for (let i = 0; i < dataset[0].length; i++) {
        const row = body.insertRow();

        const dateCell = row.insertCell();
        const date = dataset[0][i].date;
        const correctdateform = new Date(dataset[0][i].date);
        dateCell.innerHTML = d3.timeFormat("%Y-%m-%d %H:%M")(correctdateform);
        
        datanames.forEach((data, index) => {
            const cell = row.insertCell();
            const dataEntry = dataset[index][i];

            if (dataEntry) {
                cell.innerHTML = dataEntry.value; 
            }
        });
    }
}

main();
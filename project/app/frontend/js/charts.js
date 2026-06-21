import {getjsondata, get_max_y, get_min_y, updateDatanamesVisibility, reducearray} from './services/dataservice.js';

// main function of the code
async function main(){
    const authstatus = await fetch("/auth-status", { credentials: "include" });
    const status = await authstatus.json();
    const configSection = document.getElementById('config-section');
    if (status.isadmin) {
        configSection.style.display = 'block';
    } else {
        configSection.style.display = 'none';
    }

    let machineID = localStorage.getItem("machineID") || 1;
    const fullinfo = await getjsondata(machineID, status);
    console.assert(fullinfo.length === 4, 'expecting 4 items in the fullinfo list');

    const dataset = fullinfo[0];
    let datanames = fullinfo[1];
    const anomalies_data = fullinfo[2];
    let config = fullinfo[3];
    if (dataset.length > 0 && datanames.length > 0 && anomalies_data.length >= 0){
        let machineID_index = datanames.findIndex(d => d.name === "machineID");
        machineID = dataset[machineID_index][0].value;
        let sliderrange = [Math.floor(dataset[0].length / 1.1), dataset[0].length - 1];
    
        const response2 = await fetch('/get-settings');
        if (response2.ok) {
            const userSettings = await response2.json();
            if (userSettings && userSettings.datanames && userSettings.machineID) {
                datanames = JSON.parse(userSettings.datanames);
                sliderrange = userSettings.sliderrange;
                machineID = userSettings.machineID;
            }
        }
        console.log(anomalies_data);
        console.log(dataset);
        console.log(datanames);
        console.log(config);
        if (config.machineID == 1){
            populateMachineselector(datanames, sliderrange, machineID);
        }
        drawChart(dataset, datanames, config, sliderrange, anomalies_data, machineID);
    } else {
        const messageDiv = document.querySelector('.popup-message');
        messageDiv.style.display = 'block';
    }
}

/**
 * Saves user settings to the backend.
 * @param {Array<{name: string, visibile: boolean}>} datanames - Data series names and visibility.
 * @param {[number, number]} sliderrange - Boundaries of the current shown chart.
 * @param {number} machineID - The ID of the selected machine.
 */
async function saveUserSettings(datanames, sliderrange, machineID) {
    const datanamesstring = JSON.stringify(datanames);
    const data = {
        datanames: datanamesstring,
        sliderrange: sliderrange,
        machineID: machineID
    };

    const response = await fetch('/save-settings', {
        method: 'POST',
        credentials: 'include',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify(data)
    });
}


/**populates the machine selector
 * based on the backend call '/machineIDs' takes all the machineIDs and creat a 
 * corresponding number of dropdown choices and makes the selecting option possible
 * @param {Array<{name: string, visibile: boolean}>} datanames - Data series names and visibility.
 * @param {[number, number]} sliderrange - Boundaries of the current shown chart.
 * @param {number} machineID - The ID of the selected machine.
 */
async function populateMachineselector(datanames, sliderrange, machineID){
    document.getElementById('controls').style.display = 'block';
    const response = await fetch('/machineIDs');
    const data = await response.json();
    const dropdown = document.getElementById("target_id_dropdown");

    //populating dropdown
    data.machineIDs.forEach(id => {
        const option = document.createElement("option");
        option.value = id;
        option.textContent = "Machine" + id;
        dropdown.append(option);
    });
    
    dropdown.value = machineID;
    //an event listener that changes the selected machine, changes the JSON and stores the current machine's value
    dropdown.addEventListener("change", async (e1) => {
        const selectedMachineId = e1.target.value;
        localStorage.setItem("machineID", selectedMachineId);
        await saveUserSettings(datanames, sliderrange, selectedMachineId);
        location.reload();
    });
}


/** Initializes the checkboxes for each data series allowing visibility toggle.
 * This function creates checkboxes for each data series and allows toggling the visibility 
 * furthermore it plays with html and css to make a better interface for each type of averages
 * 
 * @param {Array<Array<{ date: Date, value: number }>>} dataset - Data series array.
 * @param {Array<{name: string, visible: boolean}>} datanames - Data series names and visibility.
 * @param {Object} config - the cols configuration.
 * @param {Object} svg - The SVG element of D3.js.
 * @param {Function} x - D3.js scale for the x-axis.
 * @param {Function} y - D3.js scale for the y-axis.
 * @param {number} numberofticks - Number of ticks for the x-axis.
 * @param {[number, number]} sliderrange - Boundaries of the current shown chart.
 * @param {Array<{ fail_comp: string, anomalies: Array<{ date: string, status: string }>}>} anomalies_data - Anomalies data.
 * @param {number} machineID - The ID of the selected machine.
 */
function getcheckbox(dataset, datanames, config, svg, x, y, numberofticks, sliderrange, anomalies_data, machineID) {
    const checkboxContainer = d3.select('#checkbox-container');
    //initializing the object with the different types of data
    
    let categories = {};
    let anomalies_categories;
    if (config.anomalies_cols.length === 0){
        anomalies_categories = [];
    }else{
        anomalies_categories = config.anomalies_cols[0].slice(0, -1)
    }

    config.data_categories.concat(anomalies_categories).forEach(category => {
        categories[category] = [];
    });

    datanames.forEach(item => {
        const name = item.name;
        Object.keys(categories).forEach(category_name =>{
            if (name.startsWith(category_name)){
                categories[category_name].push(item);
            }
        })
    });

    // adding the buttons with the specific attributes
    Object.keys(categories).forEach((category)=>{
        checkboxContainer.append("Button")
        .text(category.charAt(0).toUpperCase() + category.slice(1))
        .attr('class', 'category-button')
        // adding the event listener to open the div when clicked
        .on('click', () => {
            const content = d3.select(`#${category}-content`);
            content.style('display', content.style('display') === 'none' ? 'block' : 'none');
        });

    //creating the content div
    const choice = checkboxContainer.append('div')
    .attr('class', 'category-content')
    .attr('id', `${category}-content`)
    .style('display', 'none');

    //adding the label to add a checkbox and a text
    categories[category].forEach((item)=> {
        const label = choice.append('label')
        .style('display', 'flex');
        //finding the correct item to make the right changes and have the correct inputs
        const matching_item = datanames.find(d => d.name === item.name);
        label.append('input').attr('type', 'checkbox').attr('name', item.name).property('checked', matching_item.visible)
        .on('change', function() {//use of this makes the use of this form of eventlistener funcrion()
            matching_item.visible = this.checked;
            saveUserSettings(datanames, sliderrange, machineID);
            updateDatanamesVisibility(matching_item, datanames);
            update_chart(dataset, datanames, config, svg, x, y, numberofticks, sliderrange, anomalies_data);
        });
        //set the text and color
        label.append('span')
        .text(item.name.replace("_", " "))
        .style('color', 'white');
        })
    });
}


/** Main chart setup function where we setup all the settings
 * @param {Array<Array<{ date: Date, value: number }>>} dataset - Data series array.
 * @param {Array<{name: string, visible: boolean}>} datanames - Data series names and visibility.
 * @param {Object} config - the cols configuration.
 * @param {[number, number]} sliderrange - Boundaries of the current shown chart.
 * @param {Array<{ fail_comp: string, anomalies: Array<{ date: string, status: string }>}>} anomalies_data - Anomalies data.
 * @param {number} machineID - The ID of the selected machine.
 */
function drawChart(dataset, datanames, config, sliderrange, anomalies_data, machineID) {
    // Set dimensions and margins for the chart
    const sidebarWidth = window.innerWidth > 768 ? 300 : 0; // sidebar width is 300px on large screens, 0 on mobile
    const margin = { top: 130, right: 190, bottom: 40, left: sidebarWidth + 60 };
    const width = window.innerWidth - margin.left - margin.right - 50;
    const height = 700 - margin.top - margin.bottom;

    // Set up the x and y scales
    const x = d3.scaleTime().range([0, width]);
    const y = d3.scaleLinear().range([height, 0]);

    //ceating the svg element (the chart) with the needed data
    const svg = d3.select("#chart-container")
        .append("svg")
        .attr("width", width + margin.left + margin.right)
        .attr("height", height + margin.top + margin.bottom)
        .append("g")
        .attr("transform", `translate(${margin.left},${margin.top})`)

    //setting the domains
    x.domain(d3.extent(dataset.flat(), d => d.date));
    y.domain([0, get_max_y(dataset, datanames, config.data_categories) * 1.02]);

    const numberofticks = Math.floor(width / 150);
    // the g element is the the x axe, the idea is that we append the x axe to the svg. same thing for the y axe
    svg.append("g")
        .attr("class", "x-axis")
        .attr("width", width + margin.left + margin.right - 100)
        .attr("transform", `translate(0,${height})`)
        .call(d3.axisBottom(x).ticks(numberofticks).tickFormat(d3.timeFormat("%H:%M %b %d")));
    svg.append("g")
        .attr("class", "y-axis")
        .call(d3.axisLeft(y));

    getcheckbox(dataset, datanames, config, svg, x, y, numberofticks, sliderrange, anomalies_data, machineID);
    addChartTitle("PdGest01", margin, svg);
    addGridlines(svg, x, y, width, height);
    addHoverLines(width, height, svg, x, y);
    move_chart(dataset, datanames, config, svg, x, y, numberofticks, sliderrange, anomalies_data, machineID);
    xslider(dataset, datanames, config, svg, x, y, numberofticks, sliderrange, anomalies_data, width, machineID);
    update_chart(dataset, datanames, config, svg, x, y, numberofticks, sliderrange, anomalies_data);
}


/** Function to draw the lines based on the checkbox states
 * @param {Array<Array<{ date: Date, value: number }>>} dataset - Data series array.
 * @param {Array<{name: string, visible: boolean}>} datanames - Data series names and visibility.
 * @param {Object} config - the cols configuration.
 * @param {Object} svg - The SVG element of D3.js.
 * @param {Function} x - D3.js scale for the x-axis.
 * @param {Function} y - D3.js scale for the y-axis.
 */
function drawLines(dataset, datanames, config, svg, x, y) {
    // Clear existing lines before drawing new ones
    svg.selectAll(".line-path").remove();

    const wanted_names = config.data_categories;

        dataset.forEach((dataSeries, index) => {
        if (datanames[index].visible && wanted_names.map(wanted_name => datanames[index].name.startsWith(wanted_name)).includes(true)) {
            if (dataSeries.length > 0) {
               
                // Create the line function
                const line = d3.line()
                    .x(d => x(d.date))
                    .y(d => y(d.value));
                // Append the path for this data series
                svg.append("path")
                    .datum(dataSeries)
                    .attr("class", "line-path")
                    .attr("fill", "none")
                    .attr("stroke", d3.schemeCategory10[index % d3.schemeCategory10.length]) 
                    .attr("stroke-width", 1.5)
                    .attr("d", line);
            }
        }
    });
    //to make the hover line work on the lines not just the svg
    svg.selectAll(".line-path")
    .style("pointer-events", "none");
}


/**draws the anomalies as circles in the chart.
 * @param {Array<Array<{ date: Date, value: number }>>} dataset - Data series array.
 * @param {Array<{name: string, visible: boolean}>} datanames - Data series names and visibility.
 * @param {Object} config - the cols configuration.
 * @param {Object} svg - The SVG element of D3.js.
 * @param {Function} x - D3.js scale for the x-axis.
 * @param {Function} y - D3.js scale for the y-axis.
 * @param {Array<{ fail_comp: string, anomalies: Array<{ date: string, status: string }>}>} anomalies_data - Anomalies data array.
 * @param {[number, number]} sliderrange - Boundaries of the current shown chart.
 */
async function draw_anomalies(datanames, dataset, config, svg, x, y, anomalies_data, sliderrange) {
    // Clear existing circles before adding new ones
    svg.selectAll(".circle").remove();

    // Define a color scale with shades of red, going from a medium-light red to dark red
    const colorScale = d3.scaleLinear()
        .domain([1, 7])
        .range(["#ff9999", "#990000"]);

    let newdata = []
    dataset.forEach((dataseries) => {
        newdata.push(reducearray(dataseries, sliderrange[0], sliderrange[1]));
    })

    let max_y = get_max_y(newdata, datanames, config.data_categories);
    console.assert(max_y >= 0, `${max_y} max_y must be >= 0`);

    const timestampCounts = new Map();

    const resolvedData = await anomalies_data;
    Object.values(resolvedData).forEach(anomaly_Data => {
        anomaly_Data.forEach((anomaly) => {
            const dataname = datanames.find(d => d.name === anomaly.component);
            if (dataname.visible) {
                const currentdate = new Date(anomaly.date);
                const anomalyIndex = dataset[0].findIndex(d => d.date.getTime() === currentdate.getTime());

                if (anomalyIndex >= sliderrange[0] && anomalyIndex <= sliderrange[1]) {
                    const countAtTimestamp = timestampCounts.get(currentdate.getTime()) || 0;

                    timestampCounts.set(currentdate.getTime(), countAtTimestamp + 1);

                    const link = svg.append("a");

                    // Append the anomaly circle to the link
                    link.append("circle")
                        .attr("class", "circle")
                        .attr("cx", x(currentdate))
                        .attr("cy", y(max_y * 1.02))
                        .attr("r", 4)
                        .attr("fill", colorScale(anomaly.count))
                        .attr("stroke", "black")
                        .attr("stroke-width", 0.5)
                        .on("mouseover", function (e1) {
                            // Show tooltip with formatted date and component failures
                            const tooltip = d3.select("#tooltip");
                            tooltip.style("display", "block")
                                .html(`
                                    Component: ${anomaly.component}<br>
                                    Count: ${anomaly.count}<br>
                                    Date: ${d3.timeFormat("%Y-%m-%d %H:%M")(currentdate)}<br>
                                    Status: ${anomaly.status}
                                `)
                                .style("left", (e1.pageX + 10) + "px")
                                .style("top", (e1.pageY - 20) + "px")
                                .style("z-index", 101);
                        })
                        .on("mouseout", function () {
                            d3.select("#tooltip").style("display", "none");
                        });
                }
            }
        });
    });
}


/** updagtes the line paths and updates axes based on sliderrange and visibility
 * @param {Array<Array<{ date: Date, value: number }>>} dataset - Data series array.
 * @param {Array<{name: string, visible: boolean}>} datanames - Data series names and visibility.
 * @param {Object} config - the cols configuration.
 * @param {Object} svg - The SVG element of D3.js.
 * @param {Function} x - D3.js scale for the x-axis.
 * @param {Function} y - D3.js scale for the y-axis.
 * @param {number} numberofticks Number of ticks for the x-axis.
 * @param {[number, number]} sliderrange - Boundaries of the current shown chart.
 * @param {Array<{ fail_comp: string, anomalies: Array<{ date: string, status: string }>}>} anomalies_data - Anomalies data array.
 */
function update_chart(dataset, datanames, config, svg, x, y, numberofticks, sliderrange, anomalies_data) {
    let newdata = []
    dataset.forEach((dataseries) => {
        newdata.push(reducearray(dataseries, sliderrange[0], sliderrange[1]));
    })
    
    const min_y = get_min_y(newdata, datanames, config.data_categories);
    const max_y = get_max_y(newdata, datanames, config.data_categories);

    console.assert(min_y >= 0, `${min_y} min_y must be >= 0`);
    console.assert(max_y >= 0, `${max_y} max_y must be >= 0`);

    //update x and y domains
    x.domain(d3.extent(newdata.flat(), d => d.date));
    y.domain([min_y * 0.98, max_y * 1.02]);

    //update axes
    svg.select(".x-axis")
        .transition().duration(300)
        .call(d3.axisBottom(x).ticks(numberofticks).tickFormat(d3.timeFormat("%H:%M %b %d")));

    svg.select(".y-axis")
        .transition().duration(300)
        .call(d3.axisLeft(y));

    //draw data with newdata data
    drawLines(newdata, datanames, config, svg, x, y);
    draw_anomalies(datanames, dataset, config, svg, x, y, anomalies_data, sliderrange);
    }


/**
 * Function to add a title to the chart
 * @param {string} titleText - the title's text
 * @param {object} margin - chart margins
 * @param {object} svg The SVG element of D3.js.
 */
function addChartTitle(titleText, margin, svg) {
    svg.append("text")
        .attr("class", "chart-title")
        .attr("x", 50)
        .attr("y", -margin.top + 100)
        .style("font-size", "24px")
        .style("font-weight", "bold")
        .style("font-family", "sans-serif")
        .text(titleText);
}


/** Add gridlines to the chart
 * @param {Object} svg - The SVG element of D3.js.
 * @param {Function} x - D3.js scale for the x-axis.
 * @param {Function} y - D3.js scale for the y-axis.
 * @param {number} height - width of the chart.
 * @param {number} width height of the chart.
 */
function addGridlines(svg, x, y, width, height) {
    // Add vertical gridlines
    svg.selectAll(".x-grid")
        .data(x.ticks().slice(1))
        .join("line")
        .attr("class", "x-grid")
        .attr("x1", d => x(d))
        .attr("x2", d => x(d))
        .attr("y1", 0)
        .attr("y2", height)
        .attr("stroke", "#e0e0e0")
        .attr("stroke-width", 0.5);

    // Add horizontal gridlines
    svg.selectAll(".y-grid")
        .data(y.ticks().slice(1))
        .join("line")
        .attr("class", "y-grid")
        .attr("x1", 0)
        .attr("x2", width)
        .attr("y1", d => y(d))
        .attr("y2", d => y(d))
        .attr("stroke", "#e0e0e0")
        .attr("stroke-width", 0.5);
}


/** adds the hoverlines when navigating the charts and makes the exact values visible
 * @param {number} width - Width of the chart area.
 * @param {number} height - Height of the chart area.
 * @param {Object} svg - The SVG element of D3.js.
 * @param {Function} x - D3.js scale for the x-axis.
 * @param {Function} y - D3.js scale for the y-axis.
 */
function addHoverLines(width, height, svg, x, y) {
    // Create the vertical line
    const verticalLine = svg.append("line")
        .attr("class", "hover-line")
        .attr("y1", 0)
        .attr("y2", height)
        .attr("stroke", "#aaa")
        .attr("stroke-width", 1)
        .attr("stroke-dasharray", "4")
        .style("opacity", 0);

    // Create the horizontal line
    const horizontalLine = svg.append("line")
        .attr("class", "hover-line")
        .attr("x1", 0)
        .attr("x2", width)
        .attr("stroke", "#aaa")
        .attr("stroke-width", 1)
        .attr("stroke-dasharray", "4")
        .style("opacity", 0);

    // Create a text element for displaying the x value
    const xValueLabel = svg.append("text")
        .attr("class", "x-value-label")
        .attr("y", height - 5)
        .attr("text-anchor", "middle")
        .style("font-size", "12px")
        .style("fill", "#333")
        .style("opacity", 0);

    // Create a text element for displaying the y value
    const yValueLabel = svg.append("text")
        .attr("class", "y-value-label")
        .attr("x", 5)
        .attr("text-anchor", "start")
        .style("font-size", "12px")
        .style("fill", "#333")
        .style("opacity", 0);

    // Single overlay rectangle to capture mouse events
    svg.append("rect")
        .attr("width", width)
        .attr("height", height)
        .style("fill", "none")
        .style("pointer-events", "all")
        .on("mousemove", function(e1) {
            const [mouseX, mouseY] = d3.pointer(e1);

            // Update the vertical line position and visibility
            const mouseDate = x.invert(mouseX);
            verticalLine
                .attr("x1", mouseX)
                .attr("x2", mouseX)
                .style("opacity", 1);

            // Update the horizontal line position and visibility
            const mouseValue = y.invert(mouseY);
            horizontalLine
                .attr("y1", mouseY)
                .attr("y2", mouseY)
                .style("opacity", 1);

            // Update x value label
            xValueLabel
                .attr("x", mouseX)
                .text(d3.timeFormat("%H")(mouseDate))
                .style("opacity", 1);

            // Update y value label
            yValueLabel
                .attr("y", mouseY)
                .text(mouseValue.toFixed(1))
                .style("opacity", 1);
        })
        .on("mouseout", () => {
            verticalLine.style("opacity", 0);
            horizontalLine.style("opacity", 0);
            xValueLabel.style("opacity", 0);
            yValueLabel.style("opacity", 0);
        });
}


/** 
 * allows moving the chart to the right and the left when hold click and navigating to a direction.
 * @param {Array<Array<{ date: Date, value: number }>>} dataset - Data series array.
 * @param {Array<{name: string, visible: boolean}>} datanames - Data series names and visibility.
 * @param {Object} config - the cols configuration.
 * @param {Object} svg - The SVG element of D3.js.
 * @param {Function} x - D3.js scale for the x-axis.
 * @param {Function} y - D3.js scale for the y-axis.
 * @param {number} numberofticks - Number of ticks for the x-axis.
 * @param {[number, number]} sliderrange - Boundaries of the current shown chart.
 * @param {Array<{ fail_comp: string, anomalies: Array<{ date: string, status: string }>}>} anomalies_data - Anomalies data.
 * @param {number} machineID - The ID of the selected machine.
 */
function move_chart(dataset, datanames, config, svg, x, y, numberofticks, sliderrange, anomalies_data, machineID) {
    const rect = svg.select("rect");
    let dragging = null;
    const boundaries = [0, dataset[0].length - 1];
    rect.on("mousedown", function (e1) {
        let oldX = e1.pageX;
        //save the original hover event listener
        dragging = rect.on("mousemove");
        rect.on("mousemove", function (e2) {
            const xdelta = e2.pageX - oldX;
            const newrange = Math.round(xdelta);
            if (newrange !== 0) {
                const newstart = sliderrange[0] - newrange;
                const newend = sliderrange[1] - newrange;
                if (newstart >= boundaries[0] && newend <= boundaries[1]) {
                    sliderrange[0] = newstart;
                    sliderrange[1] = newend;
                    update_chart(dataset, datanames, config, svg, x, y, numberofticks, sliderrange, anomalies_data);
                    oldX = e2.pageX;
                }
            }
        });
        svg.on("mouseup", function () {
            saveUserSettings(datanames, sliderrange, machineID);
            //restore the hover event listener
            rect.on("mousemove", dragging);
            svg.on("mouseup", null);
        });

        rect.on("mouseout", function () {
            saveUserSettings(datanames, sliderrange, machineID);
            // Restore the original hover event listener
            rect.on("mousemove", dragging);
            svg.on("mouseup", null);
        });
    });
}


/** adds an xslider to change the scale of the chart when going to the left makes more data visible on the same space and less data visible when going to the right
 * @param {Array<Array<{ date: Date, value: number }>>} dataset - Data series array.
 * @param {Array<{name: string, visible: boolean}>} datanames - Data series names and visibility.
 * @param {Object} config - the cols configuration.
 * @param {Object} svg - The SVG element of D3.js.
 * @param {Function} x - D3.js scale for the x-axis.
 * @param {Function} y - D3.js scale for the y-axis.
 * @param {number} numberofticks - Number of ticks for the x-axis.
 * @param {[number, number]} sliderrange - Boundaries of the current shown chart.
 * @param {Array<{ fail_comp: string, anomalies: Array<{ date: string, status: string }>}>} anomalies_data - Anomalies data.
 * @param {number} width - width of the chart
 * @param {number} machineID - The ID of the selected machine.
 */
function xslider(dataset, datanames, config, svg, x, y, numberofticks, sliderrange, anomalies_data, width, machineID) {
    svg.select(".x-axis")
        .append("rect")
        .attr("class", "xrect")
        .attr("x", 0)
        .attr("y", -20)
        .attr("width", width)
        .attr("height", 40)
        .style("fill", "transparent")
        .style("pointer-events", "all")
        .style("cursor", "ew-resize");

    const xrect = svg.select(".xrect");
    const boundaries = [0, dataset[0].length - 1];
    let dragged = false;
    xrect.on("mousedown", function (e1) {
        let oldX = e1.pageX;
        dragged = true;
        document.body.style.userSelect = "none";
        xrect.on("mousemove", function (e2) {
            if (dragged) {
                const xdelta = e2.pageX - oldX;
                const newrange = Math.round(xdelta);
                if (newrange !== 0) {
                    if (xdelta > 0) {
                        const newstart = sliderrange[0] - newrange;
                        if (newstart >= boundaries[0]) {
                            sliderrange[0] = newstart;
                            saveUserSettings(datanames, sliderrange, machineID);
                            update_chart(dataset, datanames, config, svg, x, y, numberofticks, sliderrange, anomalies_data);
                            oldX = e2.pageX;
                        }
                    } else if (xdelta < 0) {
                        const newstart = sliderrange[0] - newrange;
                        if (newstart >= boundaries[0] && newstart <= boundaries[1]) {
                            sliderrange[0] = newstart;
                            saveUserSettings(datanames, sliderrange, machineID);
                            update_chart(dataset, datanames, config, svg, x, y, numberofticks, sliderrange, anomalies_data);
                            oldX = e2.pageX;
                        }
                    }
                }
            }
        });
        svg.on("mouseup", function () {
            dragged = false;
            xrect.on("mousemove", null);
            svg.on("mouseup", null);
            document.body.style.userSelect = "auto";
        });
        /*
        xrect.on("mouseout", function () {
            dragged = false;
            xrect.on("mousemove", null);
            svg.on("mouseup", null);
            document.body.style.userSelect = "auto";
        });
        */
    });
}


/** 
 * submits the dataset and config files to the backend 
 */
document.getElementById('data-submit').addEventListener('click', async function(){
    const config_file = document.getElementById('config-upload').files[0];
    const dataset_file = document.getElementById('dataset-upload').files[0];

    if (!config_file || !dataset_file){
        alert('please upload both files, the config text and the excel');
        return;
    }
    let Data = new FormData();
    Data.append('config', config_file);
    Data.append('dataset', dataset_file);

    const response = await fetch('/submit-files', {
        method: 'POST',
        body: Data
    });
    if (response.ok){
        console.log("suceeded to upload files");
        location.reload();
    } else {
        console.log("failed to upload files");
    }
})


main();
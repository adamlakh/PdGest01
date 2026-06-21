/**
 * fetches and translate the data
 * @param {number} machineID - number of machineID to look for
 * @param {Object} status - the status json response to check whether the user is logged in or not
 * @returns {Promise<[Array<Array<{date: Date, value: number}>>,Array<{name: string, visible: boolean}>, Array{fail_comp: string, anomalies: Array<{component: string, count: number, date: string, machineID: number, status: string }>}]>} - an array of the format `[dataset, datanames, anomalies_data, config]`:
 *  -dataset: An array of data series, where each series is an array of objects containing `{ date: Date, value: Float }`.
 *  -datanames: An array of objects containing `{ name: String, visible: Boolean }`, representing each data series' name and visibility.
 *  -anomalies_data: An array for the anomalies.
 */
export async function getjsondata(machineID, status) {
    const response = await fetch(`/dataset/${machineID}`, {method : 'POST', headers: {"Content-Type": "application/json"},
        body: JSON.stringify(status.username ? { username: status.username } : {})});
    if (!response.ok) {
        console.error("Failed to fetch dataset:", response.statusText);
        return;
    }

    const resdata = await response.json();
    const data = resdata.dataset;
    const anomalies = resdata.anomalies;
    const anomalies_data = initializeanomaliesdata(anomalies);
    const dataset = getdataset(data);
    const datanames = get_names(data);

    //assert length is the same 
    if(datanames.length !== dataset.length){
        throw new Error('datanames length is not the same as dataset')
    }

    // another type of assertion 
    console.assert(dataset.length === datanames.length, 'datanames length is not the same as dataset');

    return [dataset, datanames, anomalies_data, resdata.config];
}


/**
 * Converts JSON data into a structured dataset for charting (used in D3.js).
 * @param {Object} data - containing raw data.
 * @returns {Array<Array<{ date: Date, value: number }>>} - representing individual data points in the chart.
 */
export function getdataset(data) {
    if (Object.keys(data).length === 0) {return [];}
    
    const dataset = [];

    // itializing an array for each element (Except datetime, because we will do it differently)
    Object.keys(data).forEach(key => {
        if (key !== 'datetime') {
            dataset.push([]);
        }
    });
    if (!data.datetime) {
        throw new Error('datetime not found in excel');
    }
    data.datetime.forEach((unparseddate, index) => {
        const date = new Date(unparseddate);

        let dataindex = 0;
        Object.keys(data).forEach(key => {
            if (key !== 'datetime') {
                dataset[dataindex].push({date: date, value: data[key][index]});
                dataindex++;
            }
        });
    });
    return dataset;
}


/**
 * Extracts the names of data series and sets their initial visibility.
 * @param {Object} data -  An object containing raw data.
 * @returns {Array<{name: string, visible: boolean}>}
 */
export function get_names(data) {
    let datanames = [];
    Object.keys(data).forEach(key => {
        if (key !== 'datetime') {
            datanames.push({ name: key, visible: true});
        }
    });
    return datanames;
}


/**
 * Finds the maximum y-value across all visible data series.
 * @param {Array<Array<{ date: Date, value: number }>>} dataset - Data series array.
 * @param {Array<{name: string, visible: boolean}>} datanames - Data series names and visibility.
 * @returns {number} - The highest y-value found in visible data series.
 */
export function get_max_y(dataset, datanames, wanted_names) {
    let max_y = -Infinity;

    datanames.forEach((dataname, index) => {
        if (dataname.visible && wanted_names.map(wanted_name => datanames[index].name.startsWith(wanted_name)).includes(true)) {
            dataset[index].forEach(obj => {
                    if (obj.value > max_y) {
                        max_y = obj.value;
                    }
            });
        }
    });
    // if we didnt have a max we dont want to return -Infinity so we just return a 0
    return max_y !== -Infinity ? max_y : 0;
}


/**
 * Initialize the anomalies data by fetching and processing data from JSON (used for the dashboard).
 * @param {Object<string, Array<{component: string, date: string, count: number, status: string, machineID: number}>>} data - The input data where keys are component names and values are arrays of anomalies
 * @return {Array<Array<{component: string,date: string,count: number,status: string, machineID: number}>>} - an array of anomaly arrays
 */
export function initializeanomaliesdata(data) {
    let anomalies_data = [];
    if (data === null){
        return anomalies_data;
    }
    Object.values(data).forEach(item => {
        anomalies_data.push(item);
    });
    return anomalies_data;
}

/**
 * Finds the minimum y-value across all visible data series.
 * @param {Array<Array<{ date: Date, value: number }>>} dataset - Data series array.
 * @param {Array<{name: string, visible: boolean}>} datanames - Data series names and visibility.
 * @returns {number} - The lowest y-value found in visible data series.
 */
export function get_min_y(dataset, datanames, wanted_names) {

    let min_y = Infinity;
    datanames.forEach((dataname, index) => {
        if (dataname.visible && wanted_names.map(wanted_name => datanames[index].name.startsWith(wanted_name)).includes(true)) {
            dataset[index].forEach((obj, i) => {
                if (obj.value < min_y) {
                    min_y = obj.value;
                }
            });
        }
    });
    // if we didnt have a min we dont want to return an Infinity so we just return a 0
    return min_y !== Infinity ? min_y : 0;
}


/**
 * updates the visibility status of a data series in datanames.
 * @param {{name: string, visible: boolean}} item - Data series to update
 * @param {Array<{name: string, visible: boolean}>} datanames - Data series names and visibility.
 */
export function updateDatanamesVisibility(item, datanames) {
    const datanameItem = datanames.find(d => d.name === item.name);
    if (datanameItem) {
        datanameItem.visible = item.visible;
    } else {
        throw new Error('item not found in datanames');
    }
}


/**
 * Reduces an array based on given start and end indices.
 * @param {Array} arr - original array
 * @param {Integer} start - start index
 * @param {Integer} end - end index
 * @returns {Array} - New array containing elements within the range [start, end] of arr.
 */
export function reducearray(arr, start, end) {
    if (start > end) throw new Error("Start index cannot be greater than end index");
    if (start < 0) throw new Error("Start index cannot be negative");
    if (end >= arr.length) throw new Error("End index bigger than the array");
    const result = [];
    for (let i = start; i <= end; i++) {
        result.push(arr[i]);
    }
    return result;
}


/**
 * Takes all the information for the corresponding anomaly date
 * @param {string} wanted_date - A date in `.toISOString().slice(0, 19)` format (e.g., "2015-01-07T02:00:00").
 * @param {string} fail_comp - The name of the fail_component.
 * @param {Array<Array<{ date: Date, value: number }>>} dataset - Data series array.
 * @param {Array<{name: string, visible: boolean}>} datanames - Data series names and visibility.
 * @returns {Array<{ dataname: string, value: any }>|null} An array of objects with corresponding values from dataset, or `null` if no matching date is found.
 */
export function get_anomaly_data(wanted_date, fail_comp, dataset, datanames) {
    let corresponding_index = -1;

    for (let index = 0; index < dataset.length; index++) {
        const dataseries = dataset[index];
        for (let dataindex = 0; dataindex < dataseries.length; dataindex++) {
            const dataDate = new Date(dataseries[dataindex].date);
            if (wanted_date === dataDate.toISOString().slice(0, 19) && (datanames[index].name === fail_comp)) {
                corresponding_index = dataindex;
                console.assert(corresponding_index >= 0, `Anomalies data not found for corresponding date: ${wanted_date}`);
                break;
            }
        }if (corresponding_index !== -1) {break;}
    }if(corresponding_index === -1){
        return null;
    }
    let list = [];
    dataset.forEach((dataseries, index) => {
        list.push({
            dataname: datanames[index].name,
            value: dataseries[corresponding_index].value,
        }); 
    });
    console.assert(list.length === datanames.length, `${wanted_date}: length not is wrong`);
    return list;
}

/** regroupes anomalies_data
 * @param {<Array<{ fail_comp: string, anomalies: Array<{ date: string, status: string }> }>>} anomalies_data - the anomalies data
 * @returns {<Array<{ fail_comp: string, anomalies: Array<{ date: string, status: string }> }>>} the same one where we regroup all the anomalies under the same count 
 * (example we have anomaly1 with count 1 then the second with count 2 then count 3 => result will be only anomaly with count 3.
 */
export function correct_anomalies(anomalies_data){
    let grouped_anomalies = [];
    anomalies_data.forEach(anomalies => {
        let group = [];
        anomalies.forEach(anomaly => {
            if(anomaly.count === 1 || group.length === 0){
                group.push(anomaly);
            }else if (anomaly.count > 1 && anomaly.component === group[group.length -1].component && (new Date(anomaly.date) - new Date(group[group.length -1].date)) <= 24 * 60 * 60 * 1000){
                group[group.length -1] = anomaly;
            }
        })
        grouped_anomalies.push(group);
    })
    return grouped_anomalies;
}
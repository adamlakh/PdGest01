
import { afterEach, beforeEach } from "@jest/globals";
import { get_max_y, get_min_y , getdataset, get_names, initializeanomaliesdata, updateDatanamesVisibility, reducearray, correct_anomalies} from "./dataservice.js";

describe("get_max_y function", () => {
    //setup
    let dataset, datanames, wanted_names;
    beforeEach(() => {
        dataset = [
            [{ date: new Date(), value: 10 }, { date: new Date(), value: 20 }],
            [{ date: new Date(), value: 5 }, { date: new Date(), value: 15 }],
            [{ date: new Date(), value: 30 }, { date: new Date(), value: 25 }]
        ];
        datanames = [
            { name: "comp1", visible: true },
            { name: "comp2", visible: false },
            { name: "comp3", visible: true }
        ];
        wanted_names = ["comp"];
    });
    //teardown
    afterEach(() => {
        dataset = null;
        datanames = null;
        wanted_names = null;
    });
    //test
    test("returns correct maximum value for visible datasets", () => {
        let maxy = get_max_y(dataset, datanames, wanted_names);
        expect(maxy).toBe(30);
    });

    test("returns 0 if no visible datasets", () => {
        datanames.forEach(d => d.visible = false);
        let maxy = get_max_y(dataset, datanames, wanted_names);
        expect(maxy).toBe(0);
    });

    test("returns 0 if no matching wanted_names", () =>{
        wanted_names = ["not_present"];
        let maxy = get_max_y(dataset, datanames, wanted_names);
        expect(maxy).toBe(0);
    })
});


describe("get_min_y function", () => {
    //setup
    let dataset, datanames, wanted_names;
    beforeEach(() => {
        dataset = [
            [{ date: new Date(), value: 10 }, { date: new Date(), value: 20 }],
            [{ date: new Date(), value: 5 }, { date: new Date(), value: 15 }],
            [{ date: new Date(), value: 30 }, { date: new Date(), value: 25 }]
        ];
        datanames = [
            { name: "comp1", visible: true },
            { name: "comp2", visible: false },
            { name: "comp3", visible: true }
        ];
        wanted_names = ["comp"];
    });
    //teardown
    afterEach(() => {
        dataset = null;
        datanames = null;
        wanted_names = null;
    });
    //test
    test("returns correct minimum value for visible datasets", () => {
        let miny = get_min_y(dataset, datanames, wanted_names);
        expect(miny).toBe(10);
    });

    test("returns 0 if no visible datasets", () => {
        datanames.forEach(d => d.visible = false);
        let miny = get_min_y(dataset, datanames, wanted_names);
        expect(miny).toBe(0);
    });

    test("returns 0 if no matching wanted_names", () =>{
        wanted_names = ["not_present"];
        let miny = get_min_y(dataset, datanames, wanted_names);
        expect(miny).toBe(0);
    })
});


describe("getdataset function", () =>{
    //setup
    let data;
    beforeEach(() => {
        data = {
            datetime:["2025-03-29T12:00:00Z", "2025-03-30T12:00:00Z"],
            value1: [2,3],
            value2: [5,6]
        };
    });

    //teardown
    afterEach(() =>{
        data = null;
    })

    test("converts raw data to structured data", () =>{
        //setup 
        const dataset = getdataset(data);
        expect(dataset[0]).toEqual([
            { date: new Date("2025-03-29T12:00:00Z"), value: 2 },
            { date: new Date("2025-03-30T12:00:00Z"), value: 3 }
        ]);
        expect(dataset[1]).toEqual([
            { date: new Date("2025-03-29T12:00:00Z"), value: 5 },
            { date: new Date("2025-03-30T12:00:00Z"), value: 6 }
        ]);
    })

    test("returns empty for empty data", () =>{
        data = {};
        const dataset = getdataset(data);
        expect(dataset).toEqual([]);
    })

    test("testing throwing an exception when datetime is missing", () => {
        data = {
            value1: [2,3],
            value2: [5,6]
        };

        expect(() => getdataset(data).toThrow("datetime not found in excel"));
    })
})


describe("getnames function", () => {
    //setup
    let data;
    beforeEach(() => {
        data = {
            datetime:["2025-03-29T12:00:00Z", "2025-03-30T12:00:00Z"],
            value1: [2,3],
            value2: [5,6]
        };
    });

    //teardown
    afterEach(() =>{
        data = null;
    })

    test("getting normal names", () => {
        let datanames = get_names(data);
        expect(datanames).toEqual([{ name: "value1", visible: true },{ name: "value2", visible: true }])
    })

    test("empty data returns empty datanames", () => {
        let datanames = get_names({});
        expect(datanames).toEqual([]);
    })

    test("datetime not included in result", () => {
        let datanames = get_names(data);
        expect(datanames).not.toContain("datetime");
    })
})


describe("initializeanomaliesdata function", () => {

    let data;
    beforeEach(() => {
        data = {
            fail_comp4: [{ component: 'fail_comp4', date: '2015-01-04 09:00:00', count: 1, status: 'waiting validation', machineID: 1 }, { component: 'fail_comp4', date: '2015-01-04 12:00:00', count: 2, status: 'waiting validation', machineID: 1 }]};
    })

    afterEach(() => {
        data = null;
    })

    test("reading normal data", () => {
        let expected_result = [[
            {component: 'fail_comp4', date: '2015-01-04 09:00:00', count: 1, status: 'waiting validation', machineID: 1 },
            {component: 'fail_comp4', date: '2015-01-04 12:00:00', count: 2, status: 'waiting validation', machineID: 1 }
        ]];
        const result = initializeanomaliesdata(data);
        expect(result).toEqual(expected_result);
    })

    test("reading multiple data", () => {
        data = {
            fail_comp4: [{ component: 'fail_comp4', date: '2015-01-04 09:00:00', count: 1, status: 'waiting validation', machineID: 1 }, { component: 'fail_comp4', date: '2015-01-04 12:00:00', count: 2, status: 'waiting validation', machineID: 1 }],
            fail_comp2: [{ component: 'fail_comp3', date: '2015-01-04 09:00:00', count: 1, status: 'waiting validation', machineID: 1 }]
        };

        [[
            {component: 'fail_comp4', date: '2015-01-04 09:00:00', count: 1, status: 'waiting validation', machineID: 1 },
            {component: 'fail_comp4', date: '2015-01-04 12:00:00', count: 2, status: 'waiting validation', machineID: 1 },
            {component: 'fail_comp3', date: '2015-01-04 09:00:00', count: 1, status: 'waiting validation', machineID: 1 }
        ]];
    })

    test("empty data", () => {
        const result = initializeanomaliesdata({});
        expect(result).toEqual([]);
    })
})


describe("updateDatanamesVisibility function", () => {
    let datanames;
    beforeEach(() => {
        datanames = [
            {name: 'voltstd3h', visible: true},
            {name: 'pressuremean3h', visible: false},
            {name: 'voltmean3h', visible: true}
        ]
    })

    afterEach(() => {
        datanames = null;
    })

    test("update visibility", () => {
        const item = {name: 'voltmean3h', visible: false};
        let expected_result =[
                {name: 'voltstd3h', visible: true},
                {name: 'pressuremean3h', visible: false},
                {name: 'voltmean3h', visible: false}
            ]
        updateDatanamesVisibility(item, datanames);

        expect(datanames).toEqual(expected_result);
    })

    test("throwing the error of item not found", () => {
        const item = {name: 'not existant', visible: false};
        expect(() => {
            updateDatanamesVisibility(item, datanames);
        }).toThrow('item not found in datanames');
    })
})


describe("reducearray function", () => {
    let array, start, end;
    beforeEach(() => {
        array = [0,1,2,3,4,5];
        start = 2;
        end = 5;
    })

    afterEach(() => {
        array = null;
        start = null;
        end = null;
    })

    test("normal test", () =>{
        let result = reducearray(array, start, end);
        let expected_result = [2,3,4,5];

        expect(result).toEqual(expected_result);
    })

    test("start and ends are equal", ()=>{
        start = 2;
        end = 2;

        let result = reducearray(array, start, end);

        expect(result).toEqual([2]);
    })

    test("edge cases", () => {
        start = 0;
        end = 5;
        let result = reducearray(array, start, end);
        
        expect(result).toEqual([0,1,2,3,4,5]);
    })

    test("throws error when start > end", () => {
        const start = 4;
        const end = 2;
        
        expect(() => reducearray(array, start, end))
            .toThrow("Start index cannot be greater than end index");
    });
})


describe("correct_anomalies function", () => {
    let data;
    beforeEach(() => {
        data = [
            [{component: 'fail_comp4', date: '2015-01-04 09:00:00', count: 1, status: 'waiting validation', machineID: 1},
             {component: 'fail_comp4', date: '2015-01-04 12:00:00', count: 2, status: 'waiting validation', machineID: 1}],
            [{component: 'fail_comp3', date: '2015-01-04 09:00:00', count: 1, status: 'waiting validation', machineID: 1}]
        ];
    });

    afterEach(() => {
        data = null;
    });

    test("normal usage", () => {
        let result = correct_anomalies(data);
        let expected_result = [
            [{component: 'fail_comp4', date: '2015-01-04 12:00:00', count: 2, status: 'waiting validation', machineID: 1}],
            [{component: 'fail_comp3', date: '2015-01-04 09:00:00', count: 1, status: 'waiting validation', machineID: 1}]
        ];

        expect(result).toEqual(expected_result);
    });

    test("empty input should return empty output", () => {
        let data = [];
        let expected_result = [];
    
        expect(correct_anomalies(data)).toEqual(expected_result);
    });
    
    
})

import unittest, os
import pandas as pd
from unittest.mock import patch, AsyncMock
from services import load_data, read_new_lines, filter_data_by_id, anomaly_exists_in_dict, get_dataset_configuration, add_anomaly
from services import Anomalydata
from datetime import datetime

class File_loader_test(unittest.TestCase):
    def setUp(self):
        self.test_file_path = "test.xlsx"
        data = {
            'machineID': [1, 2, 3, 4, 5],
            'value1': [10, 20, 30, 40, 50],
            'value2': [15, 25, 35, 45, 55]
        }

        df = pd.DataFrame(data)
        df.to_excel(self.test_file_path, index=False)
        return super().setUp()
    
    def tearDown(self):
        if os.path.isfile(self.test_file_path):
            os.remove(self.test_file_path)

        return super().tearDown()
    
    def test_valid_file(self):
        #setUp
        data_dict = load_data(self.test_file_path)[0]
        unique_ids = load_data(self.test_file_path)[1]
        expected_data = {
            'machineID': [1, 2, 3, 4, 5],
            'value1': [10, 20, 30, 40, 50],
            'value2': [15, 25, 35, 45, 55]
        }
        expected_ids = [1,2,3,4,5]

        self.assertEqual(data_dict, expected_data)
        self.assertEqual(unique_ids, expected_ids)
        
    def test_unvalid_file_type(self):
        #setUp
        self.test_file_path = "test.txt"
        with open(self.test_file_path, "w") as file:
            file.write("invalid file")

        try:
            data_dict = load_data(self.test_file_path)[0]
            unique_ids = load_data(self.test_file_path)[1]
        except ValueError as e:
            self.assertEqual(str(e), f"File {self.test_file_path} is not an .xlsx file")
        else:
            self.fail("ValueError was not raised")

    def test_reading_file_with_single_column(self):
        #setUp
        data = {
            'machineID': [1, 2, 3, 4, 5],
        }
        df = pd.DataFrame(data)
        df.to_excel(self.test_file_path, index=False)
        data_dict = load_data(self.test_file_path)[0]
        unique_ids = load_data(self.test_file_path)[1]
        expected_dict = {
            'machineID': [1, 2, 3, 4, 5],
        }
        expected_ids = [1, 2, 3, 4, 5]


        self.assertEqual(data_dict, expected_dict)
        self.assertEqual(unique_ids, expected_ids)


    def test_reading_file_with_single_row(self):
        #setUp
        data = {
            'machineID': [1],
            'value1':[2],
            'value2':["hi"],
        }
        df = pd.DataFrame(data)
        df.to_excel(self.test_file_path, index=False)
        data_dict = load_data(self.test_file_path)[0]
        unique_ids = load_data(self.test_file_path)[1]
        expected_dict = {
            'machineID': [1],
            'value1':[2],
            'value2':["hi"],
        }
        expected_ids = [1]


        self.assertEqual(data_dict, expected_dict)
        self.assertEqual(unique_ids, expected_ids)

    def test_with_empty_file(self):
        #setUp
        data = {
        }
        df = pd.DataFrame(data)
        df.to_excel(self.test_file_path, index=False)
        try:
            data_dict = load_data(self.test_file_path)[0]
            unique_ids = load_data(self.test_file_path)[1]
        except AssertionError as e:
            self.assertEqual(str(e), "Expected 'machineID' column not found in the Excel file.")

class New_lines_reading_test(unittest.IsolatedAsyncioTestCase):
    def setUp(self):
        self.test_data = {
            'machineID': [1, 2, 3, 4, 5],
            'fail_comp0':[0, 0, 0, 0, 0],
            'fail_comp1':[0, 0, 0, 0, 0],
        }
        return super().setUp()

    @patch('services.Anomaly.save', new_callable=AsyncMock)
    @patch('services.Anomaly.filter', new_callable=AsyncMock)
    async def test_reading_new_lines(self, mock_filter, mock_save):
        #setup
        self.test_file_path = "test_file.xlsx"
        new_data = {
            'machineID':[2],
            'fail_comp0':[0],
            'fail_comp1':[0],
        }
        expected_result = {
            'machineID': [1, 2, 3, 4, 5, 2],
            'fail_comp0':[0, 0, 0, 0, 0, 0],
            'fail_comp1':[0, 0, 0, 0, 0, 0],
        }
        df = pd.DataFrame(new_data)
        df.to_excel(self.test_file_path, index=False)
        mock_filter.return_value = []
        result = await read_new_lines(self.test_file_path, self.test_data)

        #test
        self.assertEqual(result, expected_result)
        mock_filter.assert_called()

        #tearDown
        if os.path.isfile(self.test_file_path):
            os.remove(self.test_file_path)

    async def test_reading_empty_new_lines_on_existing_excel(self):
        #setup
        self.test_file_path = "test_file.xlsx"
        new_data = {
            'machineID':[],
            'fail_comp0':[],
            'fail_comp1':[]
        }
        expected_result = {
            'machineID': [1, 2, 3, 4, 5],
            'fail_comp0':[0, 0, 0, 0, 0],
            'fail_comp1':[0, 0, 0, 0, 0],
        }
        df = pd.DataFrame(new_data)
        df.to_excel(self.test_file_path, index=False)
        result = await read_new_lines(self.test_file_path, self.test_data)

        #test
        self.assertEqual(result, expected_result)

        #tearDown
        if os.path.isfile(self.test_file_path):
            os.remove(self.test_file_path)
            
    @patch('services.Anomaly.save', new_callable=AsyncMock)
    @patch('services.Anomaly.filter', new_callable=AsyncMock)            
    async def test_adding_duplicate_lines(self, mock_filter, mock_save):
        #setup
        self.test_file_path = "test_file.xlsx"
        new_data = {
            'machineID': [1, 2, 3, 4, 5],
            'fail_comp0':[0, 0, 0, 0, 0],
            'fail_comp1':[0, 0, 0, 0, 0],
        }
        expected_result = {
            'machineID': [1, 2, 3, 4, 5, 1, 2, 3, 4, 5],
            'fail_comp0':[0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
            'fail_comp1':[0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
        }
        df = pd.DataFrame(new_data)
        df.to_excel(self.test_file_path, index=False)
        mock_filter.return_value = []
        result = await read_new_lines(self.test_file_path, self.test_data)

        #test
        self.assertEqual(result, expected_result)
        mock_filter.assert_called()

        #tearDown
        if os.path.isfile(self.test_file_path):
            os.remove(self.test_file_path)
        
    async def test_reading_wrong_files_type(self):
        #setup
        self.test_file_path = "test_file.txt"
        with open(self.test_file_path, "w") as file:
            file.write("wrong file type")
            
        #test
        try:
            result = await read_new_lines(self.test_file_path, self.test_data)
        except AssertionError as e:
            self.assertEqual(str(e), f"File {self.test_file_path} is not an Excel file.")
        else:
            self.fail("AssertionError was not raised")

        #tearDown
        if os.path.isfile(self.test_file_path):
            os.remove(self.test_file_path)

class Filtering_data_dict(unittest.TestCase):
    def setUp(self):
        self.test_data = {
            'machineID': [1, 2, 3, 4, 5],
            'fail_comp0':[0, 0, 0, 0, 0],
            'fail_comp1':[0, 0, 0, 0, 0],
        }
        return super().setUp()

    def test_filtering_data_dict_for_matching_machineID(self):
        #setUp
        machineID = 1
        expected_result = {
            'machineID':[1],
            'fail_comp0':[0],
            'fail_comp1':[0],
        }
        result = filter_data_by_id(self.test_data, machineID)

        self.assertEqual(result, expected_result)

    def test_filtering_data_dict_with_unexisting_machineID(self):
        #setUp
        machineID = 6
        
        #test
        try:
            filter_data_by_id(self.test_data, machineID)
        except AssertionError as e:
            self.assertEqual(str(e), "No data found for the given machineID.")

    def test_filtering_with_all_rows_matching(self):
        #setup
        self.test_data = {
            'machineID': [5, 5, 5, 5, 5],
            'fail_comp0':[0, 0, 0, 0, 0],
            'fail_comp1':[0, 0, 0, 0, 0],
        }
        machineID = 5
        expected_result = {
            'machineID': [5, 5, 5, 5, 5],
            'fail_comp0':[0, 0, 0, 0, 0],
            'fail_comp1':[0, 0, 0, 0, 0],
        }
        result = filter_data_by_id(self.test_data, machineID)

        #test
        self.assertEqual(result, expected_result)

class Anomaly_exists(unittest.TestCase):
    def setUp(self):        
        self.anomalydata = Anomalydata(
            component="fail_comp1",
            date= datetime(2024, 3, 25, 10, 0, 0),
            count= 1,
            status= "waiting validation",
            machineID= 1
        )
        
        self.anomalies = {
            "fail_comp1": [Anomalydata(
            component="fail_comp1",
            date= datetime(2024, 3, 25, 10, 0, 0),
            count= 1,
            status= "waiting validation",
            machineID= 1
        ), Anomalydata(
            component="fail_comp3",
            date= datetime(2024, 3, 25, 10, 0, 0),
            count= 1,
            status= "ignored",
            machineID= 1
        )]
        }
        return super().setUp()
    
    def tearDown(self):
        return super().tearDown()
    
    def test_valid_anomaly_data_existance(self):
        #setup
        result = anomaly_exists_in_dict(self.anomalydata, self.anomalies)

        #test
        self.assertEqual(result, True)

    def test_giving_unexisting_anomaly(self):
        #setup
        self.anomalydata = Anomalydata(
            component="fail_comp2",
            date= datetime(2024, 3, 25, 10, 0, 0),
            count= 4,
            status= "ignored",
            machineID= 2
        )

        result = anomaly_exists_in_dict(self.anomalydata, self.anomalies)
        #test
        self.assertEqual(result, False)

    def test_with_unvalid_anomaly(self):
        #setup
        self.anomalydata = "fail_comp1"

        try:
            result = anomaly_exists_in_dict(self.anomalydata, self.anomalies)
        except AssertionError as e:
            #test
            self.assertEqual(str(e), "anomaly is not an Anomaly instance")
        else:
            self.fail("assertion was not caught")


class Add_anomaly(unittest.IsolatedAsyncioTestCase):
    def setUp(self):
        #setup
        self.anomalydata = Anomalydata(
            component="fail_comp2",
            date= datetime(2024, 3, 25, 10, 0, 0),
            count= 4,
            status= "ignored",
            machineID= 2
        )

        self.anomalies = {
            "fail_comp1": [Anomalydata(
            component="fail_comp1",
            date= datetime(2024, 3, 25, 10, 0, 0),
            count= 1,
            status= "waiting validation",
            machineID= 1
        ),
        Anomalydata(
            component="fail_comp1",
            date= datetime(2024, 3, 25, 12, 0, 0),
            count= 2,
            status= "ignored",
            machineID= 1
        )]
        }
        return super().setUp()
    
    def tearDown(self):
        return super().tearDown()
    
    @patch('services.save_anomaly_in_db', new_callable=AsyncMock)
    async def test_adding_normal_anomaly_test(self, mock_save):
        expected_result = {
            "fail_comp1": [
            Anomalydata(
                component="fail_comp1",
                date= datetime(2024, 3, 25, 10, 0, 0),
                count= 1,
                status= "waiting validation",
                machineID= 1
            ),
            Anomalydata(
                component="fail_comp1",
                date= datetime(2024, 3, 25, 12, 0, 0),
                count= 2,
                status= "ignored",
                machineID= 1
            )],
        "fail_comp2":[
            Anomalydata(
                component="fail_comp2",
                date= datetime(2024, 3, 25, 10, 0, 0),
                count= 4,
                status= "ignored",
                machineID= 2
            )]}

        result = await add_anomaly(self.anomalydata, self.anomalies)

        #test
        self.assertEqual(len(result), len(expected_result))
        self.assertEqual(len(result["fail_comp2"]), 1)
        self.assertEqual(result["fail_comp2"][0].component, "fail_comp2")


    async def test_adding_duplicate_anomaly(self):
        #setup
        self.duplicate_anomaly = Anomalydata(
        component="fail_comp1",
        date=datetime(2024, 3, 25, 10, 0, 0),
        count=1,
        status="waiting validation",
        machineID=1
        )
        self.original_anomalies = {"fail_comp1": [a for a in self.anomalies["fail_comp1"]]}

        result = await add_anomaly(self.duplicate_anomaly, self.anomalies)
        #test
        self.assertEqual(len(result["fail_comp1"]), len(self.original_anomalies["fail_comp1"]))

        for i, original in enumerate(self.original_anomalies["fail_comp1"]):
            self.assertEqual(result["fail_comp1"][i].component, original.component)
            self.assertEqual(result["fail_comp1"][i].date, original.date)
            self.assertEqual(result["fail_comp1"][i].count, original.count)
            self.assertEqual(result["fail_comp1"][i].status, original.status)
            self.assertEqual(result["fail_comp1"][i].machineID, original.machineID)

class test_data_set_configuration_parsing(unittest.TestCase):
    
    def setUp(self):
        self.config ="config.txt"

        with open(self.config, "w") as file:
            file.write('''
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
            ''')

        return super().setUp()
    
    def tearDown(self):
        if os.path.exists(self.config):
            os.remove(self.config)
        return super().tearDown()
    

    def test_parsing_valid_configuration(self):
        #setup
        result = get_dataset_configuration(self.config)
        expected_result = {
        'machineID': '0',
        'anomalies_cols': ['fail_comp0', 'fail_comp1', 'fail_comp2', 'fail_comp3', 'fail_comp4'],
        'wanted_anomalies_info': ['error1', 'error2', 'error3', 'error4', 'error5', 'comp1', 'comp2', 'comp3', 'comp4', 'model'],
        'data_categories': ['voltmean', 'rotatemean', 'pressuremean', 'vibrationmean','voltstd', 'rotatestd', 'pressurestd', 'vibrationstd'],
        'other_cols': ['age', 'model']
        }
        #test
        self.assertEqual(result, expected_result)

    def test_parsing_unvalid_file_content(self):
        #setup
        self.unvalid_config = "unvalid.txt"
        with open(self.unvalid_config, "w") as file:
            file.write('''
                print(hello_world)
            ''')
        result = get_dataset_configuration(self.unvalid_config)
        expected_result = {}

        #test
        self.assertEqual(result, expected_result)

        if os.path.exists(self.unvalid_config):
            os.remove(self.unvalid_config)


    def test_parsing_unvalid_file_type(self):
        #setup
        self.unvalid_config = "unvalid.xlsx"

        #test
        try:
            result = get_dataset_configuration(self.unvalid_config)
        except AssertionError as e:
            self.assertEqual(str(e), "config file must end with .txt")


if __name__ == "__main__":
    unittest.main()
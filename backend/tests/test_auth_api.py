import sys
import tempfile
import threading
import unittest
from pathlib import Path


BACKEND_DIR = Path(__file__).resolve().parents[1]
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

import app as backend_app
from models import storage


class AuthApiTestCase(unittest.TestCase):
    def setUp(self):
        self.temp_dir = tempfile.TemporaryDirectory()
        self.original_data_dir = storage.DATA_DIR
        self.original_data_files = storage.DATA_FILES
        self.original_locks = storage.LOCKS

        temp_data_dir = Path(self.temp_dir.name)
        storage.DATA_DIR = temp_data_dir
        storage.DATA_FILES = {
            'users': temp_data_dir / 'users.json',
            'sessions': temp_data_dir / 'sessions.json',
            'bookings': temp_data_dir / 'bookings.json',
            'messages': temp_data_dir / 'messages.json',
            'reviews': temp_data_dir / 'reviews.json',
            'session_whiteboards': temp_data_dir / 'session_whiteboards.json',
            'direct_messages': temp_data_dir / 'direct_messages.json',
            'notifications_read': temp_data_dir / 'notifications_read.json',
            'recordings': temp_data_dir / 'recordings.json',
        }
        storage.LOCKS = {name: threading.Lock() for name in storage.DATA_FILES}
        storage.initialize_data_files()

        self.app = backend_app.create_app()
        self.app.config['TESTING'] = True
        self.client = self.app.test_client()

    def tearDown(self):
        storage.DATA_DIR = self.original_data_dir
        storage.DATA_FILES = self.original_data_files
        storage.LOCKS = self.original_locks
        self.temp_dir.cleanup()

    def test_register_and_login(self):
        registration_payload = {
            'name': 'Test Student',
            'email': 'test.student@example.com',
            'password': 'secret123',
            'role': 'student',
            'subjects': 'Math,Science',
            'bio': 'API test user',
        }

        register_response = self.client.post('/api/register', json=registration_payload)
        self.assertEqual(register_response.status_code, 201)
        register_data = register_response.get_json()
        self.assertEqual(register_data['user']['email'], 'test.student@example.com')
        self.assertEqual(register_data['user']['subjects'], ['Math', 'Science'])

        login_response = self.client.post(
            '/api/login',
            json={'email': 'test.student@example.com', 'password': 'secret123'},
        )
        self.assertEqual(login_response.status_code, 200)
        login_data = login_response.get_json()
        self.assertEqual(login_data['user']['name'], 'Test Student')

    def test_duplicate_registration_is_rejected(self):
        registration_payload = {
            'name': 'Test Student',
            'email': 'test.student@example.com',
            'password': 'secret123',
            'role': 'student',
        }

        first_response = self.client.post('/api/register', json=registration_payload)
        second_response = self.client.post('/api/register', json=registration_payload)

        self.assertEqual(first_response.status_code, 201)
        self.assertEqual(second_response.status_code, 400)
        self.assertEqual(
            second_response.get_json()['error'],
            'An account with that email already exists.',
        )

    def test_login_rejects_invalid_credentials(self):
        response = self.client.post(
            '/api/login',
            json={'email': 'missing@example.com', 'password': 'wrongpass'},
        )

        self.assertEqual(response.status_code, 401)
        self.assertEqual(response.get_json()['error'], 'Invalid email or password.')


if __name__ == '__main__':
    unittest.main()
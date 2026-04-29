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


class RecordingsApiTestCase(unittest.TestCase):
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

        # Seed users
        storage.write_json('users', [
            {'id': 'user_t1', 'name': 'Tutor One', 'email': 'tutor@example.com', 'password': 'secret123', 'role': 'tutor', 'subjects': [], 'bio': '', 'createdAt': '2026-01-01T00:00:00+00:00'},
            {'id': 'user_s1', 'name': 'Student One', 'email': 'student@example.com', 'password': 'secret123', 'role': 'student', 'subjects': [], 'bio': '', 'createdAt': '2026-01-01T00:00:00+00:00'},
            {'id': 'user_s2', 'name': 'Student Two', 'email': 'student2@example.com', 'password': 'secret123', 'role': 'student', 'subjects': [], 'bio': '', 'createdAt': '2026-01-01T00:00:00+00:00'},
        ])

        # Seed completed live session + booking
        storage.write_json('sessions', [
            {
                'id': 'session_1',
                'tutorId': 'user_t1',
                'subject': 'Algebra Review',
                'scheduledAt': '2026-01-01T09:00:00+00:00',
                'description': 'Completed algebra session.',
                'price': 20,
                'durationMinutes': 60,
                'liveStartedAt': '2026-01-01T09:00:00+00:00',
            }
        ])
        storage.write_json('bookings', [
            {
                'id': 'booking_1',
                'sessionId': 'session_1',
                'studentId': 'user_s1',
                'tutorId': 'user_t1',
                'createdAt': '2026-01-01T08:40:00+00:00',
            }
        ])
        storage.write_json('session_whiteboards', [
            {
                'sessionId': 'session_1',
                'data': {'elements': [{'id': 'el_1'}], 'appState': {'viewBackgroundColor': '#ffffff'}},
                'updatedAt': '2026-01-01T10:00:00+00:00',
                'updatedBy': 'user_t1',
            }
        ])

        self.app = backend_app.create_app()
        self.app.config['TESTING'] = True
        self.client = self.app.test_client()

    def tearDown(self):
        storage.DATA_DIR = self.original_data_dir
        storage.DATA_FILES = self.original_data_files
        storage.LOCKS = self.original_locks
        self.temp_dir.cleanup()

    def test_recordings_generated_for_completed_live_sessions(self):
        response = self.client.get('/api/recordings?userId=user_s1&role=student')
        self.assertEqual(response.status_code, 200)
        payload = response.get_json()
        self.assertEqual(len(payload['recordings']), 1)
        self.assertEqual(payload['recordings'][0]['sessionId'], 'session_1')
        self.assertEqual(payload['recordings'][0]['whiteboardElementCount'], 1)

    def test_recording_detail_enforces_access_control(self):
        list_response = self.client.get('/api/recordings?userId=user_s1&role=student')
        recording_id = list_response.get_json()['recordings'][0]['id']

        forbidden = self.client.get(f'/api/recordings/{recording_id}?userId=user_s2&role=student')
        self.assertEqual(forbidden.status_code, 403)

        allowed = self.client.get(f'/api/recordings/{recording_id}?userId=user_t1&role=tutor')
        self.assertEqual(allowed.status_code, 200)


if __name__ == '__main__':
    unittest.main()

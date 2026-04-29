import json
import os
import threading
import time
from pathlib import Path
from tempfile import NamedTemporaryFile


BASE_DIR = Path(__file__).resolve().parent.parent
DATA_DIR = BASE_DIR / 'data'
DATA_FILES = {
    'users': DATA_DIR / 'users.json',
    'sessions': DATA_DIR / 'sessions.json',
    'bookings': DATA_DIR / 'bookings.json',
    'messages': DATA_DIR / 'messages.json',
    'reviews': DATA_DIR / 'reviews.json',
    'session_whiteboards': DATA_DIR / 'session_whiteboards.json',
    'direct_messages': DATA_DIR / 'direct_messages.json',
    'notifications_read': DATA_DIR / 'notifications_read.json',
    'recordings': DATA_DIR / 'recordings.json',
}
LOCKS = {name: threading.Lock() for name in DATA_FILES}


def initialize_data_files():
    DATA_DIR.mkdir(parents=True, exist_ok=True)
    for name, path in DATA_FILES.items():
        if not path.exists() or path.stat().st_size == 0:
            # notifications_read should be a dict, others should be lists
            default_content = '{}' if name == 'notifications_read' else '[]'
            path.write_text(default_content, encoding='utf-8')


def read_json(name):
    path = DATA_FILES[name]
    initialize_data_files()

    with LOCKS[name]:
        raw = path.read_text(encoding='utf-8').strip()
        if not raw:
            return {} if name == 'notifications_read' else []
        try:
            data = json.loads(raw)
            return data
        except json.JSONDecodeError:
            return {} if name == 'notifications_read' else []


def write_json(name, payload):
    path = DATA_FILES[name]
    initialize_data_files()

    with LOCKS[name]:
        with NamedTemporaryFile('w', delete=False, encoding='utf-8', dir=DATA_DIR) as temp_file:
            json.dump(payload, temp_file, indent=2)
            temp_file.flush()
            os.fsync(temp_file.fileno())
            temp_path = Path(temp_file.name)

        for attempt in range(5):
            try:
                temp_path.replace(path)
                break
            except PermissionError:
                if attempt == 4:
                    raise
                time.sleep(0.03 * (attempt + 1))


def next_id(items, prefix):
    highest_id = 0

    for item in items:
        identifier = item.get('id', '')
        if not identifier.startswith(f'{prefix}_'):
            continue
        try:
            highest_id = max(highest_id, int(identifier.split('_')[-1]))
        except ValueError:
            continue

    return f'{prefix}_{highest_id + 1}'
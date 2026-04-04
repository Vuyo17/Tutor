from datetime import datetime, timezone

from .storage import read_json, write_json


def list_whiteboards():
	return read_json('session_whiteboards')


def get_whiteboard(session_id):
	return next((entry for entry in list_whiteboards() if entry.get('sessionId') == session_id), None)


def save_whiteboard(session_id, data, user_id):
	whiteboards = list_whiteboards()
	updated_record = None

	for entry in whiteboards:
		if entry.get('sessionId') != session_id:
			continue

		entry['data'] = data if isinstance(data, dict) else {}
		entry['updatedAt'] = datetime.now(timezone.utc).isoformat()
		entry['updatedBy'] = user_id
		updated_record = entry
		break

	if not updated_record:
		updated_record = {
			'sessionId': session_id,
			'data': data if isinstance(data, dict) else {},
			'updatedAt': datetime.now(timezone.utc).isoformat(),
			'updatedBy': user_id,
		}
		whiteboards.append(updated_record)

	write_json('session_whiteboards', whiteboards)
	return updated_record


def clear_whiteboard(session_id, user_id):
	return save_whiteboard(session_id, {'elements': [], 'appState': {'viewBackgroundColor': '#ffffff'}}, user_id)

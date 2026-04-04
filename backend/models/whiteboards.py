from datetime import datetime, timezone

from .storage import read_json, write_json


WHITEBOARD_APP_STATE_KEYS = {
	'viewBackgroundColor',
	'currentItemStrokeColor',
	'currentItemBackgroundColor',
	'currentItemFillStyle',
	'currentItemStrokeWidth',
	'currentItemRoughness',
	'currentItemOpacity',
	'currentItemFontFamily',
	'currentItemFontSize',
	'currentItemTextAlign',
	'currentItemStartArrowhead',
	'currentItemEndArrowhead',
	'scrollX',
	'scrollY',
	'zoom',
}


def _make_json_safe(value):
	if value is None or isinstance(value, (str, int, float, bool)):
		return value

	if isinstance(value, list):
		return [_make_json_safe(item) for item in value]

	if isinstance(value, dict):
		return {
			str(key): _make_json_safe(item)
			for key, item in value.items()
		}

	return str(value)


def normalize_whiteboard_data(data):
	data = data if isinstance(data, dict) else {}
	elements = data.get('elements', [])
	app_state = data.get('appState', {})

	return {
		'elements': _make_json_safe(elements if isinstance(elements, list) else []),
		'appState': {
			key: _make_json_safe(value)
			for key, value in (app_state.items() if isinstance(app_state, dict) else [])
			if key in WHITEBOARD_APP_STATE_KEYS
		},
	}


def list_whiteboards():
	return read_json('session_whiteboards')


def get_whiteboard(session_id):
	return next((entry for entry in list_whiteboards() if entry.get('sessionId') == session_id), None)


def save_whiteboard(session_id, data, user_id):
	whiteboards = list_whiteboards()
	updated_record = None
	normalized_data = normalize_whiteboard_data(data)

	for entry in whiteboards:
		if entry.get('sessionId') != session_id:
			continue

		entry['data'] = normalized_data
		entry['updatedAt'] = datetime.now(timezone.utc).isoformat()
		entry['updatedBy'] = user_id
		updated_record = entry
		break

	if not updated_record:
		updated_record = {
			'sessionId': session_id,
			'data': normalized_data,
			'updatedAt': datetime.now(timezone.utc).isoformat(),
			'updatedBy': user_id,
		}
		whiteboards.append(updated_record)

	write_json('session_whiteboards', whiteboards)
	return updated_record


def clear_whiteboard(session_id, user_id):
	return save_whiteboard(session_id, {'elements': [], 'appState': {'viewBackgroundColor': '#ffffff'}}, user_id)

from flask import Blueprint, jsonify, request

from models.sessions import get_session_by_id, is_session_participant
from models.whiteboards import clear_whiteboard, get_whiteboard, save_whiteboard


whiteboard_blueprint = Blueprint('whiteboard', __name__)


def _get_session_and_user(session_id):
    session = get_session_by_id(session_id)
    if not session:
        return None, None, (jsonify({'error': 'Session not found.'}), 404)

    user_id = request.args.get('userId', '').strip()
    if request.method != 'GET':
        payload = request.get_json(silent=True) or {}
        user_id = payload.get('userId', '').strip()

    if not is_session_participant(session, user_id):
        return None, None, (jsonify({'error': 'Only booked participants can access the whiteboard.'}), 403)

    if not session.get('liveStartedAt'):
        return None, None, (jsonify({'error': 'The live session has not started yet.'}), 409)

    return session, user_id, None


@whiteboard_blueprint.get('/whiteboard/<session_id>')
def fetch_whiteboard(session_id):
    try:
        _, _, error_response = _get_session_and_user(session_id)
        if error_response:
            return error_response

        whiteboard = get_whiteboard(session_id)
        if not whiteboard:
            return jsonify({'whiteboard': {'sessionId': session_id, 'data': {'elements': [], 'appState': {'viewBackgroundColor': '#ffffff'}}}})

        return jsonify({'whiteboard': whiteboard})
    except Exception:
        return jsonify({'error': 'Unable to load the whiteboard right now.'}), 500


@whiteboard_blueprint.post('/whiteboard/<session_id>')
def update_whiteboard(session_id):
    try:
        session, user_id, error_response = _get_session_and_user(session_id)
        if error_response:
            return error_response

        if user_id != session.get('tutorId'):
            return jsonify({'error': 'Only the tutor can update the whiteboard.'}), 403

        payload = request.get_json(silent=True) or {}
        record = save_whiteboard(session_id, payload.get('data', {}), user_id)
        return jsonify({'whiteboard': record})
    except Exception:
        return jsonify({'error': 'Unable to save whiteboard changes right now.'}), 500


@whiteboard_blueprint.delete('/whiteboard/<session_id>')
def reset_whiteboard(session_id):
    try:
        session, user_id, error_response = _get_session_and_user(session_id)
        if error_response:
            return error_response

        if user_id != session.get('tutorId'):
            return jsonify({'error': 'Only the tutor can clear the whiteboard.'}), 403

        record = clear_whiteboard(session_id, user_id)
        return jsonify({'whiteboard': record})
    except Exception:
        return jsonify({'error': 'Unable to clear the whiteboard right now.'}), 500
from flask import Blueprint, jsonify, request

from models.recordings import get_recording_by_id, list_recordings_for_user


recordings_blueprint = Blueprint('recordings', __name__)


@recordings_blueprint.get('/recordings')
def get_recordings():
    user_id = request.args.get('userId', '').strip()
    role = request.args.get('role', '').strip().lower()

    if not user_id or role not in {'student', 'tutor'}:
        return jsonify({'error': 'Valid userId and role values are required.'}), 400

    recordings = list_recordings_for_user(user_id, role)
    return jsonify({'recordings': recordings})


@recordings_blueprint.get('/recordings/<recording_id>')
def get_recording(recording_id):
    user_id = request.args.get('userId', '').strip()
    role = request.args.get('role', '').strip().lower()

    if not user_id or role not in {'student', 'tutor'}:
        return jsonify({'error': 'Valid userId and role values are required.'}), 400

    recording = get_recording_by_id(recording_id)
    if not recording:
        return jsonify({'error': 'Recording not found.'}), 404

    if role == 'tutor' and recording.get('tutorId') != user_id:
        return jsonify({'error': 'You are not allowed to access this recording.'}), 403

    if role == 'student' and recording.get('studentId') != user_id:
        return jsonify({'error': 'You are not allowed to access this recording.'}), 403

    return jsonify({'recording': recording})

from flask import Blueprint, jsonify, request

from models.sessions import (
    create_session,
    delete_session,
    get_session_by_id,
    get_live_session_status,
    is_session_participant,
    list_sessions,
    serialize_session,
    start_live_session,
    update_session,
    validate_session_payload,
)
from models.users import find_user_by_id


sessions_blueprint = Blueprint('sessions', __name__)


def _validate_tutor(tutor_id):
    tutor = find_user_by_id(tutor_id)
    if not tutor or tutor.get('role') != 'tutor':
        return None
    return tutor


@sessions_blueprint.get('/sessions')
def get_sessions():
    subject_filter = request.args.get('subject', '').strip().lower()
    date_filter = request.args.get('date', '').strip()
    tutor_filter = request.args.get('tutorId', '').strip()

    sessions = [serialize_session(session) for session in list_sessions()]

    if subject_filter:
        sessions = [
            session for session in sessions
            if subject_filter in session['subject'].lower()
            or any(subject_filter in subject.lower() for subject in (session.get('tutor', {}) or {}).get('subjects', []))
        ]

    if date_filter:
        sessions = [session for session in sessions if session['scheduledAt'].startswith(date_filter)]

    if tutor_filter:
        sessions = [session for session in sessions if session['tutorId'] == tutor_filter]

    sessions.sort(key=lambda session: session['scheduledAt'])
    return jsonify({'sessions': sessions})


@sessions_blueprint.get('/sessions/<session_id>')
def get_session(session_id):
    session = get_session_by_id(session_id)
    if not session:
        return jsonify({'error': 'Session not found.'}), 404

    return jsonify({'session': serialize_session(session)})


@sessions_blueprint.post('/sessions/<session_id>/start')
def start_session(session_id):
    payload = request.get_json(silent=True) or {}
    actor_id = payload.get('actorId', '').strip()
    existing_session = get_session_by_id(session_id)

    if not existing_session:
        return jsonify({'error': 'Session not found.'}), 404

    updated_session, error_message = start_live_session(session_id, actor_id)
    if error_message:
        status_code = 403 if 'Only the tutor' in error_message else 400
        return jsonify({'error': error_message}), status_code

    return jsonify({
        'session': serialize_session(updated_session),
        'status': get_live_session_status(updated_session, actor_id),
    })


@sessions_blueprint.get('/sessions/<session_id>/status')
def get_session_status(session_id):
    user_id = request.args.get('userId', '').strip()
    session = get_session_by_id(session_id)

    if not session:
        return jsonify({'error': 'Session not found.'}), 404

    if not is_session_participant(session, user_id):
        return jsonify({'error': 'Only booked participants can access live session status.'}), 403

    return jsonify({'status': get_live_session_status(session, user_id)})


@sessions_blueprint.post('/sessions')
def create_tutoring_session():
    payload = request.get_json(silent=True) or {}
    tutor_id = payload.get('tutorId', '').strip()
    validation_error = validate_session_payload(payload)

    if validation_error:
      return jsonify({'error': validation_error}), 400

    tutor = _validate_tutor(tutor_id)
    if not tutor:
        return jsonify({'error': 'Only tutors can create sessions.'}), 403

    session = create_session(payload)
    return jsonify({'session': serialize_session(session)}), 201


@sessions_blueprint.put('/sessions/<session_id>')
def update_tutoring_session(session_id):
    payload = request.get_json(silent=True) or {}
    existing_session = get_session_by_id(session_id)
    if not existing_session:
        return jsonify({'error': 'Session not found.'}), 404

    validation_error = validate_session_payload(payload)
    if validation_error:
        return jsonify({'error': validation_error}), 400

    actor_id = payload.get('actorId', '').strip()
    if actor_id != existing_session.get('tutorId'):
        return jsonify({'error': 'Only the tutor who created this session can edit it.'}), 403

    updated_session = update_session(session_id, payload)
    return jsonify({'session': serialize_session(updated_session)})


@sessions_blueprint.delete('/sessions/<session_id>')
def delete_tutoring_session(session_id):
    actor_id = request.args.get('actorId', '').strip()
    existing_session = get_session_by_id(session_id)
    if not existing_session:
        return jsonify({'error': 'Session not found.'}), 404

    if actor_id != existing_session.get('tutorId'):
        return jsonify({'error': 'Only the tutor who created this session can delete it.'}), 403

    delete_session(session_id)
    return jsonify({'success': True})
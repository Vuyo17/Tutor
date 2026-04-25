from flask import Blueprint, jsonify, request

from extensions import socketio
from models.bookings import get_booking_for_session
from models.messages import create_message, list_messages
from models.sessions import get_session_by_id
from models.users import find_user_by_id


messages_blueprint = Blueprint('messages', __name__)


def _user_can_access_session(user_id, session):
    booking = get_booking_for_session(session['id'])
    return user_id == session['tutorId'] or (booking and booking.get('studentId') == user_id)


@messages_blueprint.get('/messages/<session_id>')
def get_messages(session_id):
    user_id = request.args.get('userId', '').strip()
    session = get_session_by_id(session_id)

    if not session:
        return jsonify({'error': 'Session not found.'}), 404

    if not _user_can_access_session(user_id, session):
        return jsonify({'error': 'Only session participants can view messages.'}), 403

    return jsonify({'messages': list_messages(session_id)})


@messages_blueprint.post('/messages')
def post_message():
    payload = request.get_json(silent=True) or {}
    session_id = payload.get('sessionId', '').strip()
    sender_id = payload.get('senderId', '').strip()
    content = payload.get('content', '').strip()

    if not session_id or not sender_id or len(content) < 1:
        return jsonify({'error': 'Session, sender, and content are required.'}), 400

    session = get_session_by_id(session_id)
    if not session:
        return jsonify({'error': 'Session not found.'}), 404

    if not _user_can_access_session(sender_id, session):
        return jsonify({'error': 'Only session participants can send messages.'}), 403

    sender = find_user_by_id(sender_id)
    if not sender:
        return jsonify({'error': 'Sender not found.'}), 404

    message = create_message({
        'sessionId': session_id,
        'senderId': sender_id,
        'senderName': sender['name'],
        'senderRole': sender['role'],
        'content': content,
    })

    socketio.emit('new_message', {
        'message': message,
        'sessionId': session_id,
    }, to=f'session_{session_id}')

    return jsonify({'message': message}), 201
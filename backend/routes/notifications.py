from flask import Blueprint, jsonify, request

from models.bookings import list_bookings_for_user
from models.messages import list_messages
from models.sessions import get_session_by_id


notifications_blueprint = Blueprint('notifications', __name__)


@notifications_blueprint.get('/notifications')
def get_notifications():
    user_id = request.args.get('userId', '').strip()
    role = request.args.get('role', '').strip().lower()

    if not user_id or role not in {'student', 'tutor'}:
        return jsonify({'error': 'Valid userId and role values are required.'}), 400

    notifications = []

    user_bookings = list_bookings_for_user(user_id, role)
    booked_session_ids = {booking['sessionId'] for booking in user_bookings}

    for booking in user_bookings:
        session = get_session_by_id(booking['sessionId'])
        if not session:
            continue

        notifications.append({
            'id': f"booking-{booking['id']}",
            'type': 'booking',
            'message': f"{session['subject']} was booked.",
            'createdAt': booking['createdAt'],
            'sessionId': booking['sessionId'],
        })

    for message in list_messages():
        session = get_session_by_id(message['sessionId'])
        if not session:
            continue

        is_relevant = (
            role == 'tutor' and session['tutorId'] == user_id and message['senderId'] != user_id
        ) or (
            role == 'student' and session.get('id') in booked_session_ids and message['senderId'] != user_id
        )

        if not is_relevant:
            continue

        notifications.append({
            'id': f"message-{message['id']}",
            'type': 'message',
            'message': f"New message in {session['subject']}.",
            'createdAt': message['createdAt'],
            'sessionId': message['sessionId'],
        })

    notifications.sort(key=lambda item: item['createdAt'], reverse=True)
    return jsonify({'notifications': notifications[:6]})
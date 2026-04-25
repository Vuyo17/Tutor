from flask import Blueprint, jsonify, request

from models.bookings import list_bookings_for_user
from models.messages import list_messages
from models.notifications import dismiss_notification, get_dismissed_ids, mark_all_read
from models.sessions import get_session_by_id


notifications_blueprint = Blueprint('notifications', __name__)


def _build_notifications(user_id, role):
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
    return notifications[:20]


@notifications_blueprint.get('/notifications')
def get_notifications():
    user_id = request.args.get('userId', '').strip()
    role = request.args.get('role', '').strip().lower()

    if not user_id or role not in {'student', 'tutor'}:
        return jsonify({'error': 'Valid userId and role values are required.'}), 400

    all_notifs = _build_notifications(user_id, role)
    dismissed = get_dismissed_ids(user_id)
    visible = [n for n in all_notifs if n['id'] not in dismissed]
    unread_count = len(visible)

    return jsonify({'notifications': visible, 'unreadCount': unread_count})


@notifications_blueprint.post('/notifications/dismiss')
def dismiss_notif():
    payload = request.get_json(silent=True) or {}
    user_id = payload.get('userId', '').strip()
    notif_id = payload.get('notifId', '').strip()

    if not user_id or not notif_id:
        return jsonify({'error': 'userId and notifId are required.'}), 400

    dismiss_notification(user_id, notif_id)
    return jsonify({'ok': True})


@notifications_blueprint.post('/notifications/dismiss-all')
def dismiss_all():
    payload = request.get_json(silent=True) or {}
    user_id = payload.get('userId', '').strip()
    role = payload.get('role', '').strip().lower()

    if not user_id or role not in {'student', 'tutor'}:
        return jsonify({'error': 'userId and role are required.'}), 400

    all_notifs = _build_notifications(user_id, role)
    ids = [n['id'] for n in all_notifs]
    mark_all_read(user_id, ids)
    return jsonify({'ok': True})

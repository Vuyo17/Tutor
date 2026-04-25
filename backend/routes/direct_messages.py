from flask import Blueprint, jsonify, request

from extensions import socketio
from models.direct_messages import (
    create_direct_message,
    get_conversation,
    get_conversations_summary,
    mark_messages_read,
    count_unread,
)
from models.users import find_user_by_id


direct_messages_blueprint = Blueprint('direct_messages', __name__)


@direct_messages_blueprint.get('/direct-messages/conversations')
def get_conversations():
    user_id = request.args.get('userId', '').strip()
    if not user_id:
        return jsonify({'error': 'userId is required.'}), 400

    return jsonify({'conversations': get_conversations_summary(user_id)})


@direct_messages_blueprint.get('/direct-messages/conversation')
def get_conversation_thread():
    user_id = request.args.get('userId', '').strip()
    other_id = request.args.get('otherId', '').strip()

    if not user_id or not other_id:
        return jsonify({'error': 'userId and otherId are required.'}), 400

    mark_messages_read(user_id, other_id)
    messages = get_conversation(user_id, other_id)
    return jsonify({'messages': messages})


@direct_messages_blueprint.post('/direct-messages')
def send_direct_message():
    payload = request.get_json(silent=True) or {}
    sender_id = payload.get('senderId', '').strip()
    receiver_id = payload.get('receiverId', '').strip()
    content = payload.get('content', '').strip()

    if not sender_id or not receiver_id or not content:
        return jsonify({'error': 'senderId, receiverId, and content are required.'}), 400

    sender = find_user_by_id(sender_id)
    receiver = find_user_by_id(receiver_id)

    if not sender:
        return jsonify({'error': 'Sender not found.'}), 404
    if not receiver:
        return jsonify({'error': 'Recipient not found.'}), 404

    message = create_direct_message({
        'senderId': sender_id,
        'senderName': sender['name'],
        'receiverId': receiver_id,
        'receiverName': receiver['name'],
        'content': content,
    })

    socketio.emit('direct_message', {
        'message': message,
    }, to=f'user_{receiver_id}')

    return jsonify({'message': message}), 201


@direct_messages_blueprint.get('/direct-messages/unread')
def get_unread_count():
    user_id = request.args.get('userId', '').strip()
    if not user_id:
        return jsonify({'error': 'userId is required.'}), 400

    return jsonify({'count': count_unread(user_id)})

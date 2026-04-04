from datetime import datetime, timezone

from .storage import next_id, read_json, write_json


def list_messages(session_id=None):
    messages = read_json('messages')
    if session_id:
        messages = [message for message in messages if message.get('sessionId') == session_id]
    return sorted(messages, key=lambda message: message.get('createdAt', ''))


def create_message(payload):
    messages = read_json('messages')
    message = {
        'id': next_id(messages, 'message'),
        'sessionId': payload['sessionId'],
        'senderId': payload['senderId'],
        'senderName': payload['senderName'],
        'senderRole': payload['senderRole'],
        'content': payload['content'].strip(),
        'createdAt': datetime.now(timezone.utc).isoformat(),
    }
    messages.append(message)
    write_json('messages', messages)
    return message
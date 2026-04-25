from datetime import datetime, timezone

from .storage import next_id, read_json, write_json


def list_direct_messages(user_id=None):
    messages = read_json('direct_messages')
    if user_id:
        messages = [
            m for m in messages
            if m.get('senderId') == user_id or m.get('receiverId') == user_id
        ]
    return sorted(messages, key=lambda m: m.get('createdAt', ''))


def get_conversation(user_id, other_id):
    messages = read_json('direct_messages')
    return sorted(
        [
            m for m in messages
            if (m.get('senderId') == user_id and m.get('receiverId') == other_id)
            or (m.get('senderId') == other_id and m.get('receiverId') == user_id)
        ],
        key=lambda m: m.get('createdAt', ''),
    )


def create_direct_message(payload):
    messages = read_json('direct_messages')
    message = {
        'id': next_id(messages, 'dm'),
        'senderId': payload['senderId'],
        'senderName': payload['senderName'],
        'receiverId': payload['receiverId'],
        'receiverName': payload['receiverName'],
        'content': payload['content'].strip(),
        'createdAt': datetime.now(timezone.utc).isoformat(),
        'read': False,
    }
    messages.append(message)
    write_json('direct_messages', messages)
    return message


def mark_messages_read(user_id, other_id):
    messages = read_json('direct_messages')
    updated = False
    for m in messages:
        if m.get('senderId') == other_id and m.get('receiverId') == user_id and not m['read']:
            m['read'] = True
            updated = True
    if updated:
        write_json('direct_messages', messages)


def count_unread(user_id):
    messages = read_json('direct_messages')
    return sum(1 for m in messages if m.get('receiverId') == user_id and not m.get('read'))


def get_conversations_summary(user_id):
    """Return one entry per conversation partner with latest message and unread count."""
    messages = list_direct_messages(user_id)
    convos = {}
    for m in messages:
        other_id = m['receiverId'] if m['senderId'] == user_id else m['senderId']
        other_name = m['receiverName'] if m['senderId'] == user_id else m['senderName']
        if other_id not in convos:
            convos[other_id] = {
                'otherId': other_id,
                'otherName': other_name,
                'latestMessage': m,
                'unreadCount': 0,
            }
        else:
            convos[other_id]['latestMessage'] = m

        if m.get('receiverId') == user_id and not m.get('read'):
            convos[other_id]['unreadCount'] += 1

    return sorted(convos.values(), key=lambda c: c['latestMessage']['createdAt'], reverse=True)

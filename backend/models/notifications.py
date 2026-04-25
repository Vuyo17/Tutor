from .storage import read_json, write_json


def _read(user_id):
    data = read_json('notifications_read')
    return data.get(user_id, [])


def _write(user_id, ids):
    data = read_json('notifications_read')
    data[user_id] = ids
    write_json('notifications_read', data)


def get_dismissed_ids(user_id):
    return set(_read(user_id))


def dismiss_notification(user_id, notif_id):
    ids = _read(user_id)
    if notif_id not in ids:
        ids.append(notif_id)
        _write(user_id, ids)


def mark_all_read(user_id, notif_ids):
    existing = set(_read(user_id))
    merged = list(existing | set(notif_ids))
    _write(user_id, merged)

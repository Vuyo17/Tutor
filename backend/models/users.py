from datetime import datetime, timezone

from .storage import next_id, read_json, write_json


VALID_ROLES = {'student', 'tutor'}


def list_users(role=None):
    users = read_json('users')
    if role:
        return [user for user in users if user.get('role') == role]
    return users


def find_user_by_email(email):
    normalized_email = email.strip().lower()
    return next((user for user in list_users() if user.get('email') == normalized_email), None)


def find_user_by_id(user_id):
    return next((user for user in list_users() if user.get('id') == user_id), None)


def serialize_user(user):
    return {
        'id': user['id'],
        'name': user['name'],
        'email': user['email'],
        'role': user['role'],
        'subjects': user.get('subjects', []),
        'bio': user.get('bio', ''),
        'createdAt': user['createdAt'],
    }


def validate_registration(payload):
    name = payload.get('name', '').strip()
    email = payload.get('email', '').strip().lower()
    password = payload.get('password', '').strip()
    role = payload.get('role', '').strip().lower()

    if len(name) < 2:
        return 'Name must be at least 2 characters long.'
    if '@' not in email or '.' not in email:
        return 'A valid email address is required.'
    if len(password) < 6:
        return 'Password must be at least 6 characters long.'
    if role not in VALID_ROLES:
        return 'Role must be student or tutor.'
    if find_user_by_email(email):
        return 'An account with that email already exists.'
    return None


def normalize_subjects(value):
    if isinstance(value, list):
        return [item.strip() for item in value if str(item).strip()]
    if isinstance(value, str):
        return [item.strip() for item in value.split(',') if item.strip()]
    return []


def create_user(payload):
    users = list_users()
    user = {
        'id': next_id(users, 'user'),
        'name': payload['name'].strip(),
        'email': payload['email'].strip().lower(),
        'password': payload['password'].strip(),
        'role': payload['role'].strip().lower(),
        'subjects': normalize_subjects(payload.get('subjects', [])),
        'bio': payload.get('bio', '').strip(),
        'createdAt': datetime.now(timezone.utc).isoformat(),
    }
    users.append(user)
    write_json('users', users)
    return user


def update_user_profile(user_id, payload):
    users = list_users()
    updated_user = None

    for user in users:
        if user.get('id') != user_id:
            continue

        user['name'] = payload.get('name', user['name']).strip() or user['name']
        user['bio'] = payload.get('bio', user.get('bio', '')).strip()
        user['subjects'] = normalize_subjects(payload.get('subjects', user.get('subjects', [])))
        updated_user = user
        break

    if updated_user:
        write_json('users', users)

    return updated_user
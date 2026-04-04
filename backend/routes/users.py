from flask import Blueprint, jsonify, request

from models.sessions import list_tutors
from models.users import list_users, serialize_user, update_user_profile


users_blueprint = Blueprint('users', __name__)


@users_blueprint.get('/users')
def get_users():
    role = request.args.get('role', '').strip().lower()

    if role == 'tutor':
        return jsonify({'users': list_tutors()})

    users = [serialize_user(user) for user in list_users(role=role or None)]
    return jsonify({'users': users})


@users_blueprint.put('/users/<user_id>')
def update_user(user_id):
    payload = request.get_json(silent=True) or {}
    updated_user = update_user_profile(user_id, payload)

    if not updated_user:
        return jsonify({'error': 'User not found.'}), 404

    return jsonify({'user': serialize_user(updated_user)})
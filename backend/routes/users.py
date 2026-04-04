from flask import Blueprint, jsonify, request

from models.sessions import list_tutors
from models.users import list_users, serialize_user


users_blueprint = Blueprint('users', __name__)


@users_blueprint.get('/users')
def get_users():
    role = request.args.get('role', '').strip().lower()

    if role == 'tutor':
        return jsonify({'users': list_tutors()})

    users = [serialize_user(user) for user in list_users(role=role or None)]
    return jsonify({'users': users})
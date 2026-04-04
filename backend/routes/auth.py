from flask import Blueprint, jsonify, request

from models.users import create_user, find_user_by_email, serialize_user, validate_registration


auth_blueprint = Blueprint('auth', __name__)


@auth_blueprint.post('/register')
def register_user():
    payload = request.get_json(silent=True) or {}
    validation_error = validate_registration(payload)

    if validation_error:
        return jsonify({'error': validation_error}), 400

    user = create_user(payload)
    return jsonify({'user': serialize_user(user)}), 201


@auth_blueprint.post('/login')
def login_user():
    payload = request.get_json(silent=True) or {}
    email = payload.get('email', '').strip().lower()
    password = payload.get('password', '').strip()

    if not email or not password:
        return jsonify({'error': 'Email and password are required.'}), 400

    user = find_user_by_email(email)
    if not user or user.get('password') != password:
        return jsonify({'error': 'Invalid email or password.'}), 401

    return jsonify({'user': serialize_user(user)})
from flask import Blueprint, jsonify, request

from models.reviews import list_reviews
from models.sessions import list_sessions, serialize_session
from models.users import find_user_by_id, list_users, serialize_user, update_user_profile


users_blueprint = Blueprint('users', __name__)


@users_blueprint.get('/users')
def get_users():
    role = request.args.get('role', '').strip().lower()

    if role == 'tutor':
        from models.sessions import list_tutors
        return jsonify({'users': list_tutors()})

    users = [serialize_user(user) for user in list_users(role=role or None)]
    return jsonify({'users': users})


@users_blueprint.get('/users/<user_id>')
def get_user(user_id):
    user = find_user_by_id(user_id)
    if not user:
        return jsonify({'error': 'User not found.'}), 404

    profile = serialize_user(user)

    if user.get('role') == 'tutor':
        reviews = list_reviews(user_id)
        avg_rating = round(sum(r['rating'] for r in reviews) / len(reviews), 1) if reviews else 0
        profile['averageRating'] = avg_rating
        profile['reviewCount'] = len(reviews)
        profile['reviews'] = reviews

        tutor_sessions = [
            serialize_session(s) for s in list_sessions()
            if s.get('tutorId') == user_id
        ]
        tutor_sessions.sort(key=lambda s: s['scheduledAt'])
        profile['sessions'] = tutor_sessions

    return jsonify({'user': profile})


@users_blueprint.put('/users/<user_id>')
def update_user(user_id):
    payload = request.get_json(silent=True) or {}
    updated_user = update_user_profile(user_id, payload)

    if not updated_user:
        return jsonify({'error': 'User not found.'}), 404

    return jsonify({'user': serialize_user(updated_user)})
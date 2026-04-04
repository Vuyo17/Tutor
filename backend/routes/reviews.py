from datetime import datetime

from flask import Blueprint, jsonify, request

from models.bookings import get_booking_for_session
from models.reviews import create_review, get_review_for_session, list_reviews
from models.sessions import get_session_by_id
from models.users import find_user_by_id


reviews_blueprint = Blueprint('reviews', __name__)


@reviews_blueprint.post('/reviews')
def post_review():
    payload = request.get_json(silent=True) or {}
    session_id = payload.get('sessionId', '').strip()
    tutor_id = payload.get('tutorId', '').strip()
    student_id = payload.get('studentId', '').strip()
    rating = int(payload.get('rating') or 0)

    if not session_id or not tutor_id or not student_id or rating not in {1, 2, 3, 4, 5}:
        return jsonify({'error': 'Valid session, tutor, student, and rating values are required.'}), 400

    session = get_session_by_id(session_id)
    if not session:
        return jsonify({'error': 'Session not found.'}), 404

    if session.get('tutorId') != tutor_id:
        return jsonify({'error': 'Tutor does not match the selected session.'}), 400

    booking = get_booking_for_session(session_id)
    if not booking or booking.get('studentId') != student_id:
        return jsonify({'error': 'Only the booked student can review this session.'}), 403

    if get_review_for_session(session_id, student_id):
        return jsonify({'error': 'This session has already been reviewed.'}), 409

    if datetime.fromisoformat(session['scheduledAt']) > datetime.now():
        return jsonify({'error': 'Reviews can only be added after the session time.'}), 400

    student = find_user_by_id(student_id)
    review = create_review({
        'sessionId': session_id,
        'tutorId': tutor_id,
        'studentId': student_id,
        'studentName': student['name'] if student else 'Student',
        'rating': rating,
        'comment': payload.get('comment', ''),
    })
    return jsonify({'review': review}), 201


@reviews_blueprint.get('/reviews/<tutor_id>')
def get_tutor_reviews(tutor_id):
    return jsonify({'reviews': list_reviews(tutor_id)})
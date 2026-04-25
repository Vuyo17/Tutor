from flask import Blueprint, jsonify, request

from models.bookings import create_booking, get_booking_by_id, get_booking_for_session, list_bookings_for_user, mark_booking_paid
from models.sessions import get_session_by_id, serialize_session
from models.users import find_user_by_id


bookings_blueprint = Blueprint('bookings', __name__)


@bookings_blueprint.post('/book')
def book_session():
    payload = request.get_json(silent=True) or {}
    session_id = payload.get('sessionId', '').strip()
    student_id = payload.get('studentId', '').strip()

    if not session_id or not student_id:
        return jsonify({'error': 'Session and student IDs are required.'}), 400

    session = get_session_by_id(session_id)
    if not session:
        return jsonify({'error': 'Session not found.'}), 404

    student = find_user_by_id(student_id)
    if not student or student.get('role') != 'student':
        return jsonify({'error': 'Only students can book sessions.'}), 403

    if session.get('tutorId') == student_id:
        return jsonify({'error': 'Tutors cannot book their own sessions.'}), 403

    existing_booking = get_booking_for_session(session_id)
    if existing_booking:
        return jsonify({'error': 'This session has already been booked.'}), 409

    booking = create_booking({
        'sessionId': session_id,
        'studentId': student_id,
        'tutorId': session['tutorId'],
        'price': session.get('price', 0),
    })

    return jsonify({
        'booking': booking,
        'session': serialize_session(session),
    }), 201


@bookings_blueprint.post('/bookings/<booking_id>/pay')
def pay_booking(booking_id):
    payload = request.get_json(silent=True) or {}
    student_id = payload.get('studentId', '').strip()

    booking = get_booking_by_id(booking_id)
    if not booking:
        return jsonify({'error': 'Booking not found.'}), 404

    if booking['studentId'] != student_id:
        return jsonify({'error': 'Only the student who made the booking can pay.'}), 403

    if booking.get('paymentStatus') == 'paid':
        return jsonify({'error': 'This booking has already been paid.'}), 409

    if booking.get('price', 0) == 0:
        return jsonify({'error': 'This session is free — no payment required.'}), 400

    updated = mark_booking_paid(booking_id)
    session = get_session_by_id(booking['sessionId'])
    return jsonify({
        'booking': updated,
        'session': serialize_session(session) if session else None,
    })


@bookings_blueprint.get('/bookings')
def get_bookings():
    user_id = request.args.get('userId', '').strip()
    role = request.args.get('role', '').strip().lower()

    if not user_id or role not in {'student', 'tutor'}:
        return jsonify({'error': 'Valid userId and role values are required.'}), 400

    bookings = []
    for booking in list_bookings_for_user(user_id, role):
        session = get_session_by_id(booking['sessionId'])
        if not session:
            continue
        bookings.append({
            'id': booking['id'],
            'createdAt': booking['createdAt'],
            'session': serialize_session(session),
        })

    return jsonify({'bookings': bookings})
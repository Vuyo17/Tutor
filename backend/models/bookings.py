from datetime import datetime, timezone

from .storage import next_id, read_json, write_json


def list_bookings():
    return read_json('bookings')


def get_booking_for_session(session_id):
    return next((booking for booking in list_bookings() if booking.get('sessionId') == session_id), None)


def get_booking_by_id(booking_id):
    return next((booking for booking in list_bookings() if booking.get('id') == booking_id), None)


def create_booking(payload):
    bookings = list_bookings()
    booking = {
        'id': next_id(bookings, 'booking'),
        'sessionId': payload['sessionId'],
        'studentId': payload['studentId'],
        'tutorId': payload['tutorId'],
        'price': payload.get('price', 0),
        'paymentStatus': 'free' if payload.get('price', 0) == 0 else 'pending',
        'createdAt': datetime.now(timezone.utc).isoformat(),
    }
    bookings.append(booking)
    write_json('bookings', bookings)
    return booking


def mark_booking_paid(booking_id):
    bookings = list_bookings()
    for booking in bookings:
        if booking['id'] == booking_id:
            booking['paymentStatus'] = 'paid'
            booking['paidAt'] = datetime.now(timezone.utc).isoformat()
            write_json('bookings', bookings)
            return booking
    return None


def list_bookings_for_user(user_id, role):
    bookings = list_bookings()
    if role == 'tutor':
        return [booking for booking in bookings if booking.get('tutorId') == user_id]
    return [booking for booking in bookings if booking.get('studentId') == user_id]
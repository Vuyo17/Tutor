from datetime import datetime

from .storage import next_id, read_json, write_json
from .reviews import summarize_reviews
from .users import find_user_by_id, list_users


def list_sessions():
    return read_json('sessions')


def get_session_by_id(session_id):
    return next((session for session in list_sessions() if session.get('id') == session_id), None)


def validate_session_payload(payload):
    subject = payload.get('subject', '').strip()
    scheduled_at = payload.get('scheduledAt', '').strip()
    description = payload.get('description', '').strip()

    if len(subject) < 2:
        return 'Subject must be at least 2 characters long.'
    if len(description) < 10:
        return 'Description must be at least 10 characters long.'
    if not scheduled_at:
        return 'A session date and time is required.'

    try:
        datetime.fromisoformat(scheduled_at)
    except ValueError:
        return 'Session date must be a valid ISO date.'

    return None


def create_session(payload):
    sessions = list_sessions()
    session = {
        'id': next_id(sessions, 'session'),
        'tutorId': payload['tutorId'],
        'subject': payload['subject'].strip(),
        'scheduledAt': payload['scheduledAt'].strip(),
        'description': payload['description'].strip(),
        'price': float(payload.get('price') or 0),
        'durationMinutes': int(payload.get('durationMinutes') or 60),
    }
    sessions.append(session)
    write_json('sessions', sessions)
    return session


def update_session(session_id, payload):
    sessions = list_sessions()
    updated_session = None

    for session in sessions:
        if session.get('id') != session_id:
            continue

        session.update({
            'subject': payload['subject'].strip(),
            'scheduledAt': payload['scheduledAt'].strip(),
            'description': payload['description'].strip(),
            'price': float(payload.get('price') or 0),
            'durationMinutes': int(payload.get('durationMinutes') or 60),
        })
        updated_session = session
        break

    if updated_session:
        write_json('sessions', sessions)

    return updated_session


def delete_session(session_id):
    sessions = list_sessions()
    remaining_sessions = [session for session in sessions if session.get('id') != session_id]

    if len(remaining_sessions) == len(sessions):
        return False

    write_json('sessions', remaining_sessions)
    return True


def serialize_session(session):
    tutor = find_user_by_id(session['tutorId'])
    booking = next((entry for entry in read_json('bookings') if entry.get('sessionId') == session['id']), None)
    booked_student = find_user_by_id(booking['studentId']) if booking else None
    rating_summary = summarize_reviews(session['tutorId'])
    return {
        'id': session['id'],
        'tutorId': session['tutorId'],
        'subject': session['subject'],
        'scheduledAt': session['scheduledAt'],
        'description': session['description'],
        'price': session.get('price', 0),
        'durationMinutes': session.get('durationMinutes', 60),
        'tutor': {
            'id': tutor['id'],
            'name': tutor['name'],
            'subjects': tutor.get('subjects', []),
            'bio': tutor.get('bio', ''),
            'averageRating': rating_summary['averageRating'],
            'reviewCount': rating_summary['reviewCount'],
        } if tutor else None,
        'booking': {
            'id': booking['id'],
            'studentId': booking['studentId'],
            'studentName': booked_student['name'] if booked_student else 'Booked student',
        } if booking else None,
    }


def serialize_tutor(user):
    rating_summary = summarize_reviews(user['id'])
    return {
        'id': user['id'],
        'name': user['name'],
        'email': user['email'],
        'subjects': user.get('subjects', []),
        'bio': user.get('bio', ''),
        'averageRating': rating_summary['averageRating'],
        'reviewCount': rating_summary['reviewCount'],
    }


def list_tutors():
    return [serialize_tutor(user) for user in list_users(role='tutor')]
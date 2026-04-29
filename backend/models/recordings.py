from datetime import datetime, timedelta, timezone

from .bookings import list_bookings
from .sessions import list_sessions
from .storage import next_id, read_json, write_json
from .users import find_user_by_id
from .whiteboards import get_whiteboard


def _parse_datetime(value):
    if not value:
        return None

    try:
        parsed = datetime.fromisoformat(value)
    except ValueError:
        return None

    if parsed.tzinfo is None:
        return parsed.replace(tzinfo=timezone.utc)

    return parsed.astimezone(timezone.utc)


def _serialize_datetime(value):
    if not value:
        return None
    return value.astimezone(timezone.utc).isoformat()


def _is_completed_live_session(session, booking_by_session_id):
    if not session.get('liveStartedAt'):
        return False

    if session.get('id') not in booking_by_session_id:
        return False

    scheduled_at = _parse_datetime(session.get('scheduledAt'))
    if not scheduled_at:
        return False

    duration_minutes = int(session.get('durationMinutes') or 60)
    ended_at = scheduled_at + timedelta(minutes=duration_minutes)
    return ended_at <= datetime.now(timezone.utc)


def _recording_payload(session, booking, existing=None):
    tutor = find_user_by_id(session.get('tutorId', ''))
    student = find_user_by_id(booking.get('studentId', ''))
    whiteboard = get_whiteboard(session['id'])
    whiteboard_elements = ((whiteboard or {}).get('data') or {}).get('elements') or []

    scheduled_at = _parse_datetime(session.get('scheduledAt'))
    duration_minutes = int(session.get('durationMinutes') or 60)
    ended_at = (scheduled_at + timedelta(minutes=duration_minutes)) if scheduled_at else None

    payload = {
        'sessionId': session['id'],
        'subject': session.get('subject', 'Session recording'),
        'tutorId': booking.get('tutorId') or session.get('tutorId'),
        'tutorName': (tutor or {}).get('name') or 'Tutor',
        'studentId': booking.get('studentId'),
        'studentName': (student or {}).get('name') or 'Student',
        'startedAt': session.get('liveStartedAt'),
        'endedAt': _serialize_datetime(ended_at),
        'durationMinutes': duration_minutes,
        'status': 'ready',
        'whiteboardElementCount': len(whiteboard_elements),
        'whiteboardUpdatedAt': (whiteboard or {}).get('updatedAt'),
        'playbackUrl': f"/sessions/{session['id']}/live",
    }

    if existing:
        payload['id'] = existing['id']
        payload['createdAt'] = existing.get('createdAt') or datetime.now(timezone.utc).isoformat()
    else:
        payload['createdAt'] = datetime.now(timezone.utc).isoformat()

    return payload


def list_recordings():
    return read_json('recordings')


def sync_completed_recordings():
    recordings = list_recordings()
    sessions = list_sessions()
    bookings = list_bookings()

    booking_by_session_id = {booking.get('sessionId'): booking for booking in bookings}
    existing_by_session_id = {recording.get('sessionId'): recording for recording in recordings}

    updated = False

    for session in sessions:
        session_id = session.get('id')
        if not session_id:
            continue

        if not _is_completed_live_session(session, booking_by_session_id):
            continue

        booking = booking_by_session_id.get(session_id)
        existing = existing_by_session_id.get(session_id)
        payload = _recording_payload(session, booking, existing)

        if existing:
            if any(existing.get(key) != value for key, value in payload.items()):
                existing.update(payload)
                updated = True
            continue

        payload['id'] = next_id(recordings, 'recording')
        recordings.append(payload)
        updated = True

    if updated:
        write_json('recordings', recordings)

    return sorted(recordings, key=lambda item: item.get('endedAt') or item.get('createdAt') or '', reverse=True)


def list_recordings_for_user(user_id, role):
    recordings = sync_completed_recordings()
    if role == 'tutor':
        return [recording for recording in recordings if recording.get('tutorId') == user_id]
    return [recording for recording in recordings if recording.get('studentId') == user_id]


def get_recording_by_id(recording_id):
    return next((recording for recording in sync_completed_recordings() if recording.get('id') == recording_id), None)

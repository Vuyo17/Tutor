from .storage import next_id, read_json, write_json


def list_reviews(tutor_id=None):
    reviews = read_json('reviews')
    if tutor_id:
        reviews = [review for review in reviews if review.get('tutorId') == tutor_id]
    return reviews


def get_review_for_session(session_id, student_id):
    return next(
        (
            review for review in list_reviews()
            if review.get('sessionId') == session_id and review.get('studentId') == student_id
        ),
        None,
    )


def create_review(payload):
    reviews = list_reviews()
    review = {
        'id': next_id(reviews, 'review'),
        'sessionId': payload['sessionId'],
        'tutorId': payload['tutorId'],
        'studentId': payload['studentId'],
        'studentName': payload['studentName'],
        'rating': int(payload['rating']),
        'comment': payload.get('comment', '').strip(),
    }
    reviews.append(review)
    write_json('reviews', reviews)
    return review


def summarize_reviews(tutor_id):
    reviews = list_reviews(tutor_id)
    review_count = len(reviews)
    average_rating = round(sum(review['rating'] for review in reviews) / review_count, 1) if review_count else 0
    return {
        'averageRating': average_rating,
        'reviewCount': review_count,
    }
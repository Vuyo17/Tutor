import { apiRequest } from './api.js'

export async function getReviews(tutorId) {
  const response = await apiRequest(`/reviews/${tutorId}`)
  return response.reviews
}

export async function createReview(payload) {
  const response = await apiRequest('/reviews', {
    method: 'POST',
    body: JSON.stringify(payload),
  })

  return response.review
}
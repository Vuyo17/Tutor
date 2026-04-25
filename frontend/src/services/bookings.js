import { apiRequest } from './api.js'

export async function bookSession(payload) {
  const response = await apiRequest('/book', {
    method: 'POST',
    body: JSON.stringify(payload),
  })

  return response
}

export async function payForBooking(bookingId, studentId) {
  const response = await apiRequest(`/bookings/${bookingId}/pay`, {
    method: 'POST',
    body: JSON.stringify({ studentId }),
  })

  return response
}

export async function getBookings(userId, role) {
  const response = await apiRequest(`/bookings?userId=${userId}&role=${role}`)
  return response.bookings
}
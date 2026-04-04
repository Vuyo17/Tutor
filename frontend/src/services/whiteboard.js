import { apiRequest } from './api.js'

export async function getWhiteboard(sessionId, userId) {
  const response = await apiRequest(`/whiteboard/${sessionId}?userId=${userId}`)
  return response.whiteboard
}

export async function saveWhiteboard(sessionId, userId, data) {
  const response = await apiRequest(`/whiteboard/${sessionId}`, {
    method: 'POST',
    body: JSON.stringify({ userId, data }),
  })

  return response.whiteboard
}

export async function clearWhiteboard(sessionId, userId) {
  const response = await apiRequest(`/whiteboard/${sessionId}`, {
    method: 'DELETE',
    body: JSON.stringify({ userId }),
  })

  return response.whiteboard
}
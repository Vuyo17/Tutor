import { apiRequest } from './api.js'

export async function getMessages(sessionId, userId) {
  const response = await apiRequest(`/messages/${sessionId}?userId=${userId}`)
  return response.messages
}

export async function sendMessage(payload) {
  const response = await apiRequest('/messages', {
    method: 'POST',
    body: JSON.stringify(payload),
  })

  return response.message
}
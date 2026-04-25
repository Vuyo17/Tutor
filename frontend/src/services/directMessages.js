import { apiRequest } from './api.js'

export async function getConversations(userId) {
  const response = await apiRequest(`/direct-messages/conversations?userId=${userId}`)
  return response.conversations
}

export async function getConversationThread(userId, otherId) {
  const response = await apiRequest(`/direct-messages/conversation?userId=${userId}&otherId=${otherId}`)
  return response.messages
}

export async function sendDirectMessage(payload) {
  const response = await apiRequest('/direct-messages', {
    method: 'POST',
    body: JSON.stringify(payload),
  })
  return response.message
}

export async function getUnreadCount(userId) {
  const response = await apiRequest(`/direct-messages/unread?userId=${userId}`)
  return response.count
}

import { apiRequest } from './api.js'

export async function getNotifications(userId, role) {
  const response = await apiRequest(`/notifications?userId=${userId}&role=${role}`)
  return response.notifications
}
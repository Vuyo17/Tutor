import { apiRequest } from './api.js'

export async function getNotifications(userId, role) {
  const response = await apiRequest(`/notifications?userId=${userId}&role=${role}`)
  return { notifications: response.notifications, unreadCount: response.unreadCount }
}

export async function dismissNotification(userId, notifId) {
  return apiRequest('/notifications/dismiss', {
    method: 'POST',
    body: JSON.stringify({ userId, notifId }),
  })
}

export async function dismissAllNotifications(userId, role) {
  return apiRequest('/notifications/dismiss-all', {
    method: 'POST',
    body: JSON.stringify({ userId, role }),
  })
}

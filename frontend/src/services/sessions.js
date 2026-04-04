import { apiRequest } from './api.js'

export async function getSessions(filters = {}) {
  const params = new URLSearchParams()

  Object.entries(filters).forEach(([key, value]) => {
    if (value) {
      params.set(key, value)
    }
  })

  const query = params.toString() ? `?${params.toString()}` : ''
  const response = await apiRequest(`/sessions${query}`)
  return response.sessions
}

export async function getSessionById(sessionId) {
  const response = await apiRequest(`/sessions/${sessionId}`)
  return response.session
}

export async function getLiveSessionStatus(sessionId, userId) {
  const response = await apiRequest(`/sessions/${sessionId}/status?userId=${userId}`)
  return response.status
}

export async function startLiveSession(sessionId, actorId) {
  const response = await apiRequest(`/sessions/${sessionId}/start`, {
    method: 'POST',
    body: JSON.stringify({ actorId }),
  })

  return response
}

export async function createSession(payload) {
  const response = await apiRequest('/sessions', {
    method: 'POST',
    body: JSON.stringify(payload),
  })

  return response.session
}

export async function updateSession(sessionId, payload) {
  const response = await apiRequest(`/sessions/${sessionId}`, {
    method: 'PUT',
    body: JSON.stringify(payload),
  })

  return response.session
}

export async function deleteSession(sessionId, actorId) {
  const response = await apiRequest(`/sessions/${sessionId}?actorId=${actorId}`, {
    method: 'DELETE',
  })

  return response.success
}
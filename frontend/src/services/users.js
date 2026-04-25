import { apiRequest } from './api.js'

export async function getTutors() {
  const response = await apiRequest('/users?role=tutor')
  return response.users
}

export async function getUserById(userId) {
  const response = await apiRequest(`/users/${userId}`)
  return response.user
}

export async function updateProfile(userId, payload) {
  const response = await apiRequest(`/users/${userId}`, {
    method: 'PUT',
    body: JSON.stringify(payload),
  })

  return response.user
}
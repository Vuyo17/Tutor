import { apiRequest } from './api.js'

export async function registerUser(payload) {
  const response = await apiRequest('/register', {
    method: 'POST',
    body: JSON.stringify(payload),
  })

  return response.user
}

export async function loginUser(payload) {
  const response = await apiRequest('/login', {
    method: 'POST',
    body: JSON.stringify(payload),
  })

  return response.user
}
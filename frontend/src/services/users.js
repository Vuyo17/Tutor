import { apiRequest } from './api.js'

export async function getTutors() {
  const response = await apiRequest('/users?role=tutor')
  return response.users
}
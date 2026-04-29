import { apiRequest } from './api.js'

export async function getRecordings(userId, role) {
  const response = await apiRequest(`/recordings?userId=${userId}&role=${role}`)
  return response.recordings || []
}

export async function getRecordingById(recordingId, userId, role) {
  const response = await apiRequest(`/recordings/${recordingId}?userId=${userId}&role=${role}`)
  return response.recording
}

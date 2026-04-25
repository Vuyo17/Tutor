const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || '/api'

export async function apiRequest(path, options = {}) {
  const method = (options.method || 'GET').toUpperCase()
  const hasBody = options.body !== undefined
  const headers = {
    ...(hasBody && method !== 'GET' && method !== 'HEAD'
      ? { 'Content-Type': 'application/json' }
      : {}),
    ...(options.headers || {}),
  }

  const response = await fetch(`${API_BASE_URL}${path}`, {
    headers,
    ...options,
  })

  if (!response.ok) {
    const errorPayload = await response.json().catch(() => ({ error: 'Request failed' }))
    throw new Error(errorPayload.error || 'Request failed')
  }

  return response.json()
}
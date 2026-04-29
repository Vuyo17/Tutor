const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || '/api'

function emitSystemAlert(message) {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('app:system-alert', {
      detail: { message },
    }))
  }
}

export async function apiRequest(path, options = {}) {
  const method = (options.method || 'GET').toUpperCase()
  const hasBody = options.body !== undefined
  const headers = {
    ...(hasBody && method !== 'GET' && method !== 'HEAD'
      ? { 'Content-Type': 'application/json' }
      : {}),
    ...(options.headers || {}),
  }

  let response
  try {
    response = await fetch(`${API_BASE_URL}${path}`, {
      headers,
      ...options,
    })
  } catch (error) {
    emitSystemAlert('Network error. Please check your connection and try again.')
    throw error
  }

  if (!response.ok) {
    const errorPayload = await response.json().catch(() => ({ error: 'Request failed' }))
    const message = errorPayload.error || 'Request failed'
    emitSystemAlert(message)
    throw new Error(message)
  }

  return response.json()
}
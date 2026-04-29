import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react'

import useLocalStorage from '../hooks/useLocalStorage.js'
import { getBookings } from '../services/bookings.js'
import { getNotifications } from '../services/notifications.js'
import { getSessions } from '../services/sessions.js'
import { connectSocket } from '../services/socket.js'

import './ToastCenter.css'

const ToastContext = createContext(null)

function buildId() {
  if (typeof crypto !== 'undefined' && crypto.randomUUID) {
    return crypto.randomUUID()
  }
  return `${Date.now()}-${Math.random().toString(16).slice(2)}`
}

function pickIcon(kind) {
  if (kind === 'success') return '✓'
  if (kind === 'warning') return '!'
  if (kind === 'error') return '⚠'
  return 'i'
}

function playToastTone() {
  const AudioContextCtor = window.AudioContext || window.webkitAudioContext
  if (!AudioContextCtor) {
    return
  }

  const context = new AudioContextCtor()
  const oscillator = context.createOscillator()
  const gain = context.createGain()

  oscillator.type = 'sine'
  oscillator.frequency.value = 880
  gain.gain.value = 0.0001

  oscillator.connect(gain)
  gain.connect(context.destination)

  const now = context.currentTime
  gain.gain.exponentialRampToValueAtTime(0.08, now + 0.01)
  gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.17)
  oscillator.start(now)
  oscillator.stop(now + 0.2)
}

export function ToastProvider({ children, currentUser }) {
  const [toasts, setToasts] = useState([])
  const [soundEnabled, setSoundEnabled] = useLocalStorage('tutorflow-toast-sound', true)
  const timersRef = useRef(new Map())
  const seenNotificationIdsRef = useRef(new Set())
  const seenBookingIdsRef = useRef(new Set())
  const remindedSessionIdsRef = useRef(new Set())
  const initializedRef = useRef(false)

  const dismissToast = useCallback((toastId) => {
    const timeoutId = timersRef.current.get(toastId)
    if (timeoutId) {
      clearTimeout(timeoutId)
      timersRef.current.delete(toastId)
    }
    setToasts((prev) => prev.filter((item) => item.id !== toastId))
  }, [])

  const pushToast = useCallback((payload) => {
    const id = buildId()
    const toast = {
      id,
      kind: payload.kind || 'info',
      title: payload.title || 'Notification',
      message: payload.message || '',
      duration: payload.duration ?? 5500,
    }

    setToasts((prev) => [toast, ...prev].slice(0, 5))

    if (soundEnabled && !payload.silent) {
      try {
        playToastTone()
      } catch {
        // Ignore autoplay restrictions and audio errors.
      }
    }

    const timeoutId = setTimeout(() => dismissToast(id), toast.duration)
    timersRef.current.set(id, timeoutId)
  }, [dismissToast, soundEnabled])

  useEffect(() => {
    return () => {
      timersRef.current.forEach((timeoutId) => clearTimeout(timeoutId))
      timersRef.current.clear()
    }
  }, [])

  useEffect(() => {
    const onSystemAlert = (event) => {
      const message = event.detail?.message || 'A system alert was raised.'
      pushToast({
        kind: 'error',
        title: 'System alert',
        message,
      })
    }

    const onOffline = () => {
      pushToast({ kind: 'warning', title: 'Connection lost', message: 'You are offline. Some updates may be delayed.' })
    }

    const onOnline = () => {
      pushToast({ kind: 'success', title: 'Back online', message: 'Realtime updates are available again.' })
    }

    window.addEventListener('app:system-alert', onSystemAlert)
    window.addEventListener('offline', onOffline)
    window.addEventListener('online', onOnline)

    return () => {
      window.removeEventListener('app:system-alert', onSystemAlert)
      window.removeEventListener('offline', onOffline)
      window.removeEventListener('online', onOnline)
    }
  }, [pushToast])

  useEffect(() => {
    seenNotificationIdsRef.current.clear()
    seenBookingIdsRef.current.clear()
    remindedSessionIdsRef.current.clear()
    initializedRef.current = false
    setToasts([])
  }, [currentUser?.id, setToasts])

  useEffect(() => {
    if (!currentUser) {
      return undefined
    }

    const socket = connectSocket()
    socket.emit('register_user', { userId: currentUser.id })

    const onDirectMessage = (event) => {
      const message = event?.message
      if (!message || message.receiverId !== currentUser.id) {
        return
      }

      pushToast({
        kind: 'info',
        title: 'New message',
        message: `${message.senderName || 'Someone'}: ${message.content}`,
      })
    }

    socket.on('direct_message', onDirectMessage)
    return () => {
      socket.off('direct_message', onDirectMessage)
    }
  }, [currentUser, pushToast])

  useEffect(() => {
    if (!currentUser) {
      return undefined
    }

    let canceled = false

    const pollNotifications = async () => {
      try {
        const data = await getNotifications(currentUser.id, currentUser.role)
        if (canceled) return

        const bookingItems = data.notifications.filter((item) => item.type === 'booking')
        if (!initializedRef.current) {
          bookingItems.forEach((item) => seenNotificationIdsRef.current.add(item.id))
          return
        }

        bookingItems.forEach((item) => {
          if (!seenNotificationIdsRef.current.has(item.id)) {
            seenNotificationIdsRef.current.add(item.id)
            pushToast({
              kind: 'success',
              title: 'Booking confirmation',
              message: item.message,
            })
          }
        })
      } catch {
        // Let apiRequest emit system alerts.
      }
    }

    const pollBookings = async () => {
      try {
        const bookings = await getBookings(currentUser.id, currentUser.role)
        if (canceled) return

        if (!initializedRef.current) {
          bookings.forEach((booking) => seenBookingIdsRef.current.add(booking.id))
          return
        }

        bookings.forEach((booking) => {
          if (!seenBookingIdsRef.current.has(booking.id)) {
            seenBookingIdsRef.current.add(booking.id)
            const subject = booking.session?.subject || 'Session'
            pushToast({
              kind: 'success',
              title: 'Booking updated',
              message: `${subject} is now on your schedule.`,
            })
          }
        })
      } catch {
        // Let apiRequest emit system alerts.
      }
    }

    const pollReminders = async () => {
      try {
        const sessions = await getSessions(currentUser.role === 'tutor' ? { tutorId: currentUser.id } : {})
        if (canceled) return

        const now = Date.now()
        sessions.forEach((session) => {
          if (currentUser.role === 'student' && session.booking?.studentId !== currentUser.id) {
            return
          }

          const startsAt = new Date(session.scheduledAt).getTime()
          if (Number.isNaN(startsAt)) {
            return
          }

          const minutesUntil = (startsAt - now) / 60000
          if (minutesUntil <= 5 && minutesUntil > 0 && !remindedSessionIdsRef.current.has(session.id)) {
            remindedSessionIdsRef.current.add(session.id)
            pushToast({
              kind: 'warning',
              title: 'Session reminder',
              message: `${session.subject} starts in ${Math.max(1, Math.round(minutesUntil))} minute(s).`,
            })
          }
        })
      } catch {
        // Let apiRequest emit system alerts.
      }
    }

    pollNotifications()
    pollBookings()
    pollReminders()

    const fastInterval = window.setInterval(() => {
      pollNotifications()
      pollBookings()
    }, 20000)

    const reminderInterval = window.setInterval(() => {
      pollReminders()
    }, 60000)

    initializedRef.current = true

    return () => {
      canceled = true
      window.clearInterval(fastInterval)
      window.clearInterval(reminderInterval)
    }
  }, [currentUser, pushToast])

  const contextValue = useMemo(() => ({
    pushToast,
    dismissToast,
    soundEnabled,
    setSoundEnabled,
  }), [dismissToast, pushToast, setSoundEnabled, soundEnabled])

  return (
    <ToastContext.Provider value={contextValue}>
      {children}
      <aside className="toast-viewport" aria-live="polite" aria-atomic="false">
        <div className="toast-toolbar">
          <button type="button" onClick={() => setSoundEnabled((prev) => !prev)}>
            {soundEnabled ? 'Sound on' : 'Sound off'}
          </button>
        </div>
        {toasts.map((toast) => (
          <article key={toast.id} className="toast-card" data-kind={toast.kind}>
            <div className="toast-icon" aria-hidden="true">{pickIcon(toast.kind)}</div>
            <div className="toast-content">
              <p className="toast-title">{toast.title}</p>
              <p className="toast-message">{toast.message}</p>
            </div>
            <button
              className="toast-close"
              type="button"
              aria-label="Dismiss"
              onClick={() => dismissToast(toast.id)}
            >
              ×
            </button>
          </article>
        ))}
      </aside>
    </ToastContext.Provider>
  )
}

export function useToast() {
  const context = useContext(ToastContext)
  if (!context) {
    throw new Error('useToast must be used within ToastProvider')
  }
  return context
}

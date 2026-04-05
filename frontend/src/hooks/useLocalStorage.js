import { useEffect, useState } from 'react'

function parseStoredValue(storedValue, initialValue) {
  try {
    return JSON.parse(storedValue)
  } catch {
    if (typeof initialValue === 'string') {
      return storedValue
    }

    return initialValue
  }
}

function useLocalStorage(key, initialValue) {
  const [value, setValue] = useState(() => {
    const storedValue = window.localStorage.getItem(key)
    return storedValue !== null ? parseStoredValue(storedValue, initialValue) : initialValue
  })

  useEffect(() => {
    window.localStorage.setItem(key, JSON.stringify(value))
  }, [key, value])

  return [value, setValue]
}

export default useLocalStorage
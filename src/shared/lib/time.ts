/** "1:05" from milliseconds (rounded up, never below 0). */
export function formatTime(ms: number): string {
  const total = Math.max(0, Math.ceil(ms / 1000))
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, '0')}`
}

/** A date and time in Arabic, like "١٣ ديسمبر ٢٠٢٦، ٣:٠٥ م". */
export function formatDate(ms: number): string {
  if (!ms) return ''
  try {
    return new Date(ms).toLocaleString('ar-EG', { dateStyle: 'medium', timeStyle: 'short' })
  } catch {
    return new Date(ms).toLocaleString()
  }
}

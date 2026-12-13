import { useToastStore } from './toast-store'

/** The message box. Put it once at the root of the page; screen readers read each new message. */
export function Toast() {
  const { message, shown } = useToastStore()
  return (
    <div className={`toast ${shown ? 'show' : ''}`} role="status" aria-live="polite">
      {message}
    </div>
  )
}

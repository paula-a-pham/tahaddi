import { t } from '@/shared/texts'
import './footer.css'

/** The copyright line at the bottom of the organizer screens (in English, left to right). */
export function Footer() {
  return (
    <footer className="footer" dir="ltr" lang="en">
      <p>{t('copyright')}</p>
      <p>{t('sourceCode')}</p>
    </footer>
  )
}

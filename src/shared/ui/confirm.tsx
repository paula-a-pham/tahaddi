import { t } from '@/shared/texts'
import { useConfirmStore } from './confirm-store'
import { Modal } from './modal'

/** The yes/no popup. Put it once at the root, after everything else, so it shows over any other popup.
 * "إلغاء", ✕, Esc or a click outside answer no; the red button answers yes. */
export function ConfirmHost() {
  const ask = useConfirmStore((s) => s.ask)
  if (!ask) return null
  const done = (yes: boolean) => {
    useConfirmStore.setState({ ask: null })
    ask.answer(yes)
  }
  return (
    <Modal
      title={ask.title}
      closeLabel={t('cancel')}
      onClose={() => done(false)}
      className="modal--confirm"
      footer={
        <>
          {/* The safe answer has the focus, so a stray Enter doesn't delete anything. */}
          <button className="btn btn--ghost" type="button" autoFocus onClick={() => done(false)}>
            {t('cancel')}
          </button>
          <button className="btn btn--bad" type="button" onClick={() => done(true)}>
            {ask.yes}
          </button>
        </>
      }
    >
      <p className="confirm__text">{ask.text}</p>
    </Modal>
  )
}

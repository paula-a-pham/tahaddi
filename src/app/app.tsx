import { useGameClock } from '@/features/run-game'
import { ControlPage } from '@/pages/control'
import { EditorPage } from '@/pages/editor'
import { HistoryPage } from '@/pages/history'
import { HomePage } from '@/pages/home'
import { SetupPage } from '@/pages/setup'
import { useRoute } from '@/shared/router'
import { Toast } from '@/shared/ui'
import { Footer } from '@/widgets/footer'
import { Topbar } from '@/widgets/topbar'

function Screen() {
  const route = useRoute()
  if (route.name === 'editor') return <EditorPage key={route.id} id={route.id} />
  if (route.name === 'setup') return <SetupPage key={route.id} id={route.id} />
  if (route.name === 'control') return <ControlPage />
  if (route.name === 'history') return <HistoryPage key={route.id} id={route.id} />
  return <HomePage />
}

export function App() {
  // The match clock keeps running on every screen (a timeout counts even while the organizer is elsewhere).
  useGameClock()
  return (
    <>
      <Topbar />
      <main className="page">
        <Screen />
      </main>
      <Footer />
      <Toast />
    </>
  )
}

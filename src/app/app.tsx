import { useEffect } from 'react'
import { useGameClock } from '@/features/run-game'
import { ControlPage } from '@/pages/control'
import { EditorPage } from '@/pages/editor'
import { HistoryPage } from '@/pages/history'
import { HomePage } from '@/pages/home'
import { SetupPage } from '@/pages/setup'
import { isLargeScreen } from '@/shared/lib'
import { navigate, useRoute } from '@/shared/router'
import { ConfirmHost, Toast } from '@/shared/ui'
import { Footer } from '@/widgets/footer'
import { Topbar } from '@/widgets/topbar'

// Matches are played only on a computer with a large screen: on a phone or tablet, setup and control go back home.
const canPlay = isLargeScreen()

function Screen() {
  const route = useRoute()
  const blocked = !canPlay && (route.name === 'setup' || route.name === 'control')
  useEffect(() => {
    if (blocked) navigate({ name: 'home' })
  }, [blocked])
  if (blocked) return <HomePage />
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
      <ConfirmHost />
    </>
  )
}

import { EditorPage } from '@/pages/editor'
import { HomePage } from '@/pages/home'
import { useRoute } from '@/shared/router'
import { Toast } from '@/shared/ui'
import { Topbar } from '@/widgets/topbar'

function Screen() {
  const route = useRoute()
  if (route.name === 'editor') return <EditorPage key={route.id} id={route.id} />
  return <HomePage />
}

export function App() {
  return (
    <>
      <Topbar />
      <main className="page">
        <Screen />
      </main>
      <Toast />
    </>
  )
}

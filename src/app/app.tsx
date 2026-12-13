import { HomePage } from '@/pages/home'
import { Toast } from '@/shared/ui'
import { Topbar } from '@/widgets/topbar'

export function App() {
  return (
    <>
      <Topbar />
      <main className="page">
        <HomePage />
      </main>
      <Toast />
    </>
  )
}

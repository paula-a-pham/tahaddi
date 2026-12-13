import { TEXTS } from '@/shared/texts'

export function App() {
  return (
    <main className="home">
      <h1 className="home__title">{TEXTS.appName}</h1>
      <p className="home__text">{TEXTS.tagline}</p>
    </main>
  )
}

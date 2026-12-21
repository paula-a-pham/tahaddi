import { create } from 'zustand'
import { findMatch, recordResult } from '@/entities/match'
import { db } from '@/shared/db'
import { clone, Fx, playSound } from '@/shared/lib'
import { t } from '@/shared/texts'
import { showToast } from '@/shared/ui'
import { newGame } from './rules'
import type { FxName, Game } from './types'

const KEY = 'game'

/** The running match (or null). It is saved on the device after every change, so it survives a reload. */
export const useGameStore = create<{ game: Game | null }>(() => ({ game: null }))

export const getGame = () => useGameStore.getState().game

const saveGame = (game: Game | null) => {
  const done: Promise<unknown> = game ? db.values.put({ key: KEY, value: game }) : db.values.delete(KEY)
  done.catch(() => showToast(t('storageFull')))
}

export async function loadGame() {
  const row = await db.values.get(KEY)
  const game = row?.value as Game | undefined
  useGameStore.setState({ game: game && typeof game === 'object' && Array.isArray(game.teams) ? game : null })
}

type FxPlayer = (name: FxName) => void

/** Plays an effect on this screen. The audience screen link replaces it while the audience screen is connected. */
let playFx: FxPlayer = (name) => {
  playSound(name)
  if (name === 'correct') Fx.confetti(120)
  else if (name === 'winner') Fx.celebrate()
  else if (name === 'wrong' || name === 'timeout') {
    Fx.flash('bad')
    Fx.shake(document.querySelector('main'))
  }
}

export function setFxPlayer(player: FxPlayer) {
  playFx = player
}

/** Change the running game with one of the rules; saves it, records the result when the match ends (and again when a score is fixed after the end), and plays the effect. */
export function applyRule(change: (g: Game) => FxName | null) {
  const current = getGame()
  if (!current) return
  const next = clone(current)
  const fx = change(next)
  useGameStore.setState({ game: next })
  saveGame(next)
  const scoresChanged = next.teams.some((x, i) => x.score !== current.teams[i].score) || next.winner !== current.winner
  if (next.phase === 'finished' && next.winner !== null && (current.phase !== 'finished' || scoresChanged)) {
    // A fix after the end keeps the time the match ended.
    const at = current.phase === 'finished' ? (findMatch(next.matchId)?.lastResult?.at ?? Date.now()) : Date.now()
    recordResult(next.matchId, { teams: next.teams.map((x) => x.name), scores: next.teams.map((x) => x.score), winner: next.winner, at }, next.log)
  }
  if (fx) playFx(fx)
}

/** Start a match with these team names. */
export function startGame(matchId: string, names: string[]): boolean {
  const m = findMatch(matchId)
  if (!m) return false
  const game = newGame(m, names)
  useGameStore.setState({ game })
  saveGame(game)
  playFx('start')
  return true
}

/** Close the running match (its result, if finished, is already saved with the match). */
export function clearGame() {
  useGameStore.setState({ game: null })
  saveGame(null)
}

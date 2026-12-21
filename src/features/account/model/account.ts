import { create } from 'zustand'
import { setCompetition } from '@/entities/competition'
import { DEFAULT_LOOK, updateLook } from '@/entities/look'
import { ACCOUNT_MATCH_LIMIT, clearMatches, dropMatches, normalizeMatch, setMatchLimit, type Match } from '@/entities/match'
import { supabase, takeResetLink } from '@/shared/api'
import { SETTINGS_UPDATED_AT, db, tellOtherTabs } from '@/shared/db'
import { SYNC_KEY_PREFIXES, markAllForUpload, pendingCount, syncOnce, useSyncStore } from './sync'
import { supabaseRemote, type Remote } from './remote'

/** Signed in on a device with matches made without an account: those, and the account's own. */
export interface UploadAsk {
  local: Match[]
  account: Match[]
}

/** The account on this device. `askUpload`: signed in on a device with matches made without an account. */
interface AccountState {
  enabled: boolean
  userId: string | null
  email: string | null
  askUpload: UploadAsk | null
  /** Back from the "forgot password" email: the organizer sets a new password. */
  recovering: boolean
}

export const useAccountStore = create<AccountState>(() => ({
  enabled: !!supabase,
  userId: null,
  email: null,
  askUpload: null,
  recovering: false,
}))

/** Which account this device's data belongs to (empty: made without an account). */
const DEVICE_USER = 'accountUser'
const SYNC_EVERY_MS = 30_000

let remote: Remote = supabaseRemote
let running: Promise<void> | null = null
let again = false
let timer: ReturnType<typeof setTimeout> | undefined

/** For the tests: use a fake server. */
export function setRemote(r: Remote) {
  remote = r
}

/** Only one tab of the app syncs at a time (the others wait for it). */
const oneTabAtATime = <T>(sync: () => Promise<T>): Promise<T> => (navigator.locks ? navigator.locks.request('tahaddi-sync', sync) : sync())

/** Sync now (or right after the sync that is already running). */
export async function syncNow(): Promise<void> {
  const { userId, askUpload } = useAccountStore.getState()
  if (!userId || askUpload !== null) return
  if (running) {
    again = true
    return running
  }
  running = (async () => {
    do {
      again = false
      if (!navigator.onLine) {
        useSyncStore.setState({ status: (await pendingCount()) ? 'waiting' : 'synced' })
        return
      }
      useSyncStore.setState({ status: 'syncing' })
      try {
        const { full } = await oneTabAtATime(() => syncOnce(remote, userId))
        useSyncStore.setState({ status: full ? 'full' : (await pendingCount()) ? 'waiting' : 'synced', lastSync: Date.now() })
      } catch {
        useSyncStore.setState({ status: navigator.onLine ? 'error' : 'waiting' })
      }
    } while (again)
  })().finally(() => {
    running = null
  })
  return running
}

/** A change on this device: sync a moment later (several quick changes go together). */
function syncSoon() {
  clearTimeout(timer)
  timer = setTimeout(() => void syncNow(), 1500)
}

/** The matches in the account (none if they can't be read now: the account's limit still stops extra ones). */
async function accountMatches(): Promise<Match[]> {
  try {
    const rows = await remote.pullMatches(null)
    return rows.filter((r) => !r.deleted && r.data).map((r) => normalizeMatch(r.data))
  } catch {
    return []
  }
}

async function onSignedIn(userId: string, email: string | null) {
  const owner = (await db.values.get(DEVICE_USER))?.value
  const recovering = useAccountStore.getState().recovering
  if (owner === userId) {
    useAccountStore.setState({ userId, email, recovering })
    return void syncNow()
  }
  const local = (await db.matches.toArray()).map(normalizeMatch)
  if (!local.length) {
    await db.values.put({ key: DEVICE_USER, value: userId })
    useAccountStore.setState({ userId, email, recovering })
    return void syncNow()
  }
  // The organizer chooses: add them to the account or not, or which to keep when they don't all fit.
  useAccountStore.setState({ userId, email, recovering, askUpload: { local, account: await accountMatches() } })
}

/** How many different matches the device and the account have together. */
export const totalMatches = (ask: UploadAsk) => new Set([...ask.local, ...ask.account].map((m) => m.id)).size

/** Signed in on a device with matches made without an account: add them to the account, or remove them from this device. */
export async function answerUpload(add: boolean) {
  const { userId } = useAccountStore.getState()
  if (!userId) return
  if (add) await markAllForUpload()
  else await clearDeviceData()
  await db.values.put({ key: DEVICE_USER, value: userId })
  useAccountStore.setState({ askUpload: null })
  await syncNow()
}

/**
 * The device and the account together have more matches than the account holds: keep only these (at most the limit).
 * The others are deleted: from this device, and from the account.
 */
export async function keepMatches(keep: ReadonlySet<string>) {
  const { userId, askUpload } = useAccountStore.getState()
  if (!userId || !askUpload || keep.size > ACCOUNT_MATCH_LIMIT) return
  const at = Date.now()
  await dropMatches(askUpload.local.filter((m) => !keep.has(m.id)).map((m) => m.id))
  const keptHere = askUpload.local.filter((m) => keep.has(m.id)).map((m) => m.id)
  const dropFromAccount = askUpload.account.filter((m) => !keep.has(m.id)).map((m) => m.id)
  await db.changes.clear()
  await db.changes.bulkPut([
    ...keptHere.map((id) => ({ key: `match:${id}`, at })),
    ...dropFromAccount.map((id) => ({ key: `match:${id}`, at, deleted: true })),
    { key: 'settings', at },
  ])
  await db.values.put({ key: SETTINGS_UPDATED_AT, value: at })
  await db.values.put({ key: DEVICE_USER, value: userId })
  useAccountStore.setState({ askUpload: null })
  await syncNow()
}

/** Changed their mind while choosing: sign out again, and leave this device as it was. */
export async function cancelSignIn() {
  useAccountStore.setState({ userId: null, email: null, askUpload: null })
  useSyncStore.setState({ status: 'off', lastSync: null })
  await supabase?.auth.signOut({ scope: 'local' })
}

/** The account's data leaves this device (it stays in the account). */
async function clearDeviceData() {
  await clearMatches()
  setCompetition('', true)
  updateLook(DEFAULT_LOOK, true)
  await db.changes.clear()
  const keys = (await db.values.toCollection().primaryKeys()).filter((k) => SYNC_KEY_PREFIXES.some((p) => k.startsWith(p)))
  await db.values.bulkDelete([...keys, SETTINGS_UPDATED_AT, DEVICE_USER])
  tellOtherTabs({ kind: 'all' })
}

/** Start: read the saved sign-in, follow sign-in changes, and keep syncing. */
export async function startAccount() {
  if (!supabase) return
  // Signed in: the account's limit of matches applies.
  useAccountStore.subscribe((s) => setMatchLimit(s.userId ? ACCOUNT_MATCH_LIMIT : null))
  supabase.auth.onAuthStateChange((event, session) => {
    if (event === 'PASSWORD_RECOVERY') useAccountStore.setState({ recovering: true })
    const user = session?.user
    if (user && user.id !== useAccountStore.getState().userId) void onSignedIn(user.id, user.email ?? null)
    if (!user && useAccountStore.getState().userId) {
      useAccountStore.setState({ userId: null, email: null, askUpload: null })
      useSyncStore.setState({ status: 'off' })
    }
  })
  const { data } = await supabase.auth.getSession()
  // Opened from the "forgot password" email: ask for the new password.
  if (takeResetLink() && data.session) useAccountStore.setState({ recovering: true })
  if (data.session) await onSignedIn(data.session.user.id, data.session.user.email ?? null)

  db.changes.hook('creating', syncSoon)
  db.changes.hook('updating', syncSoon)
  addEventListener('online', () => void syncNow())
  addEventListener('offline', () => void syncNow())
  document.addEventListener('visibilitychange', () => document.visibilityState === 'visible' && void syncNow())
  setInterval(() => void syncNow(), SYNC_EVERY_MS)
}

/* ---------- sign-in actions; each returns an error code for the dialog, or null ---------- */

export type AccountError = 'offline' | 'wrong' | 'exists' | 'weak' | 'tooMany' | 'notConfirmed' | 'other'

function errorCode(e: unknown): AccountError {
  if (!navigator.onLine) return 'offline'
  const err = e as { code?: string; message?: string; name?: string }
  if (err?.code === 'invalid_credentials') return 'wrong'
  if (err?.code === 'email_not_confirmed') return 'notConfirmed'
  if (err?.code === 'user_already_exists' || err?.code === 'email_exists') return 'exists'
  if (err?.code === 'weak_password') return 'weak'
  if (err?.code?.startsWith('over_')) return 'tooMany'
  if (err?.name === 'AuthRetryableFetchError' || err?.message === 'Failed to fetch') return 'offline'
  return 'other'
}

async function run(action: () => Promise<{ error: unknown }>): Promise<AccountError | null> {
  if (!supabase) return 'other'
  if (!navigator.onLine) return 'offline'
  try {
    const { error } = await action()
    return error ? errorCode(error) : null
  } catch (e) {
    return errorCode(e)
  }
}

export const signIn = (email: string, password: string) => run(() => supabase!.auth.signInWithPassword({ email, password }))

/** Where the emailed links (activation, new password) open the app again. */
const backToApp = () => `${location.origin}${location.pathname}`

/**
 * Make an account. The email must be confirmed: Supabase sends an activation link, and the account works once it's
 * clicked (proves the email is real). Returns 'confirm' when the link was sent.
 */
export async function signUp(email: string, password: string): Promise<AccountError | 'confirm' | null> {
  let needsConfirm = false
  const error = await run(async () => {
    const res = await supabase!.auth.signUp({ email, password, options: { emailRedirectTo: backToApp() } })
    needsConfirm = !res.error && !res.data.session
    // Supabase answers an email that already has an account like a new one, without a session and without identities.
    if (!res.error && res.data.user && res.data.user.identities?.length === 0) return { error: { code: 'user_already_exists' } }
    return res
  })
  return error ?? (needsConfirm ? 'confirm' : null)
}

/** Send the activation link again. */
export const resendActivation = (email: string) =>
  run(() => supabase!.auth.resend({ type: 'signup', email, options: { emailRedirectTo: backToApp() } }))

/** Email a link to set a new password; it opens the app again. */
export const sendPasswordReset = (email: string) =>
  run(() => supabase!.auth.resetPasswordForEmail(email, { redirectTo: `${backToApp()}?reset=1` }))

export async function setNewPassword(password: string) {
  const error = await run(() => supabase!.auth.updateUser({ password }))
  if (!error) useAccountStore.setState({ recovering: false })
  return error
}

/**
 * Sign out. Changes still waiting to upload would be lost, so without internet it stops and says so
 * (unless `force`). The account's data leaves this device; it stays in the account.
 */
export async function signOut(force = false): Promise<'waiting' | null> {
  if (!supabase) return null
  await syncNow()
  if (!force && (await pendingCount())) return 'waiting'
  await supabase.auth.signOut({ scope: 'local' })
  await clearDeviceData()
  useAccountStore.setState({ userId: null, email: null, askUpload: null })
  useSyncStore.setState({ status: 'off', lastSync: null })
  return null
}

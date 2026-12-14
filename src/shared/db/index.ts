import Dexie, { type EntityTable } from 'dexie'

/** A saved record: an object with a string id. */
export interface StoredRecord {
  id: string
}

/** Something that changed on this device and isn't uploaded to the account yet ("match:<id>" or "settings"). */
export interface Change {
  key: string
  /** When it changed (ms). */
  at: number
}

/** One value saved under a name (the competition name, the running game, …). */
export interface KeyValue {
  key: string
  value: unknown
}

/**
 * The app's local database in the browser (IndexedDB, through Dexie).
 * Each kind of record has its own table. Records are stored as they are; each layer checks its own data when it loads it.
 */
export class AppDb extends Dexie {
  matches!: EntityTable<StoredRecord, 'id'>
  values!: EntityTable<KeyValue, 'key'>
  changes!: EntityTable<Change, 'key'>

  constructor(name = 'tahaddi') {
    super(name)
    this.version(1).stores({
      matches: 'id',
      values: 'key',
    })
    // 2: the changes waiting to be uploaded to the account
    this.version(2).stores({
      matches: 'id',
      values: 'key',
      changes: 'key',
    })
  }
}

export const db = new AppDb()

/** Note that something changed, so the next sync uploads it (kept even when signed out: signing in can upload it). */
export function markChanged(key: string, at = Date.now()) {
  db.changes.put({ key, at }).catch(() => {})
}

/** When the settings (competition name and look) last changed on this device (ms). */
export const SETTINGS_UPDATED_AT = 'settingsUpdatedAt'

/** Note that the settings changed. */
export function markSettingsChanged() {
  const at = Date.now()
  markChanged('settings', at)
  db.values.put({ key: SETTINGS_UPDATED_AT, value: at }).catch(() => {})
}

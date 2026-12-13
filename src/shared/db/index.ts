import Dexie, { type EntityTable } from 'dexie'

/** A saved record: an object with a string id. */
export interface StoredRecord {
  id: string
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

  constructor(name = 'tahaddi') {
    super(name)
    this.version(1).stores({
      matches: 'id',
      values: 'key',
    })
  }
}

export const db = new AppDb()

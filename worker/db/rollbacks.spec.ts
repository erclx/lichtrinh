import { applyD1Migrations } from 'cloudflare:test'
import { env } from 'cloudflare:workers'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'

// Tables the platform or the migration runner own, which a rollback leaves.
const SYSTEM_TABLE = /^(sqlite_|_cf_|d1_migrations$)/

async function appTables() {
  const { results } = await env.DB.prepare(
    "select name from sqlite_master where type = 'table'",
  ).all<{ name: string }>()
  return results.map((row) => row.name).filter((n) => !SYSTEM_TABLE.test(n))
}

async function appliedMigrations() {
  const { results } = await env.DB.prepare(
    'select name from d1_migrations',
  ).all<{ name: string }>()
  return results.map((row) => row.name)
}

async function columnsOf(table: string) {
  const { results } = await env.DB.prepare(
    'select name from pragma_table_info(?)',
  )
    .bind(table)
    .all<{ name: string }>()
  return results.map((row) => row.name)
}

async function rollBack(name: string) {
  const rollback = env.TEST_ROLLBACKS.find((r) => r.name === name)
  if (rollback === undefined) throw new Error(`No rollback named ${name}`)
  await env.DB.batch(rollback.queries.map((q) => env.DB.prepare(q)))
}

async function rollBackEverything() {
  const newestFirst = [...env.TEST_ROLLBACKS].reverse()
  for (const rollback of newestFirst) {
    await rollBack(rollback.name)
  }
}

// Storage persists across the cases in one file, so a case that rolled back
// would leave the next one unmigrated without this.
beforeEach(async () => {
  await applyD1Migrations(env.DB, env.TEST_MIGRATIONS)
})

describe('migrations', () => {
  it('start each spec file with the users table empty', async () => {
    const row = await env.DB.prepare('select count(*) as n from users').first<{
      n: number
    }>()

    expect(row?.n).toBe(0)
  })

  it('pair every migration with a rollback of the same name', () => {
    const migrations = env.TEST_MIGRATIONS.map((m) => m.name)
    const rollbacks = env.TEST_ROLLBACKS.map((r) => r.name)

    expect(rollbacks).toEqual(migrations)
  })
})

describe('rolling back the practice migration', () => {
  async function insertTrip(id: string, practiceOwner: string | null) {
    await env.DB.prepare(
      `insert into trips
         (id, name, starts_on, ends_on, time_zone, currency, home_currency, version, practice_owner)
       values (?, 'Invented Trip', '2031-01-01', '2031-01-02', 'Asia/Ho_Chi_Minh', 'VND', 'VND', 1, ?)`,
    )
      .bind(id, practiceOwner)
      .run()
  }

  // The color case below counts every stored trip, so these leave none.
  afterEach(async () => {
    await env.DB.batch([
      env.DB.prepare("delete from trips where id = 'shared-trip'"),
      env.DB.prepare("delete from users where id = 'rollback-owner'"),
    ])
  })

  it('drops the practice and tutorial columns alone', async () => {
    await rollBack('0008_practice.sql')

    expect(await columnsOf('trips')).not.toContain('practice_owner')
    expect(await columnsOf('trips')).toContain('color')
    expect(await columnsOf('users')).not.toContain('tutorial_step')
    expect(await columnsOf('users')).toContain('language')
  })

  it('leaves no practice index', async () => {
    await rollBack('0008_practice.sql')

    const row = await env.DB.prepare(
      "select count(*) as n from sqlite_master where name = 'trips_practice_owner_idx'",
    ).first<{ n: number }>()
    expect(row?.n).toBe(0)
  })

  it('removes practice trips, so none reads as shared after', async () => {
    await env.DB.prepare(
      `insert into users (id, username, display_name, role, created_at)
       values ('rollback-owner', 'rollback-owner', 'Invented Owner', 'member', 0)`,
    ).run()
    await insertTrip('shared-trip', null)
    await insertTrip('practice-trip', 'rollback-owner')

    await rollBack('0008_practice.sql')

    const { results } = await env.DB.prepare(
      "select id from trips where id in ('shared-trip', 'practice-trip')",
    ).all<{ id: string }>()
    expect(results).toEqual([{ id: 'shared-trip' }])
  })

  it('removes its own d1_migrations row alone', async () => {
    await rollBack('0008_practice.sql')

    expect(await appliedMigrations()).toEqual([
      '0000_init.sql',
      '0001_accounts.sql',
      '0002_trips_entries.sql',
      '0003_chats.sql',
      '0004_transcriptions.sql',
      '0005_notices.sql',
      '0006_entry_done.sql',
      '0007_trip_color.sql',
    ])
  })
})

describe('the trip color migration', () => {
  it('cycles the six colors over existing trips in start order', async () => {
    await rollBack('0008_practice.sql')
    await rollBack('0007_trip_color.sql')
    const insert = env.DB.prepare(
      `insert into trips
         (id, name, starts_on, ends_on, time_zone, currency, home_currency, version)
       values (?, 'Invented Trip', ?, ?, 'Asia/Ho_Chi_Minh', 'VND', 'USD', 1)`,
    )
    await env.DB.batch([
      insert.bind('trip-c', '2031-03-01', '2031-03-02'),
      insert.bind('trip-a', '2031-01-01', '2031-01-02'),
      insert.bind('trip-b', '2031-02-01', '2031-02-02'),
    ])

    await applyD1Migrations(env.DB, env.TEST_MIGRATIONS)

    const { results } = await env.DB.prepare(
      'select id, color from trips order by id',
    ).all<{ id: string; color: string }>()
    expect(results).toEqual([
      { id: 'trip-a', color: 'teal' },
      { id: 'trip-b', color: 'amber' },
      { id: 'trip-c', color: 'plum' },
    ])
  })
})

describe('rolling back the trip color migration', () => {
  it('drops the color column from trips alone', async () => {
    await rollBack('0008_practice.sql')
    await rollBack('0007_trip_color.sql')

    expect(await columnsOf('trips')).not.toContain('color')
    expect(await columnsOf('trips')).toContain('home_currency')
  })

  it('removes its own d1_migrations row alone', async () => {
    await rollBack('0008_practice.sql')
    await rollBack('0007_trip_color.sql')

    expect(await appliedMigrations()).toEqual([
      '0000_init.sql',
      '0001_accounts.sql',
      '0002_trips_entries.sql',
      '0003_chats.sql',
      '0004_transcriptions.sql',
      '0005_notices.sql',
      '0006_entry_done.sql',
    ])
  })
})

describe('rolling back the entry done migration', () => {
  it('drops the done column from entries alone', async () => {
    await rollBack('0008_practice.sql')
    await rollBack('0007_trip_color.sql')
    await rollBack('0006_entry_done.sql')

    expect(await columnsOf('entries')).not.toContain('done')
    expect(await columnsOf('entries')).toContain('cost_minor')
  })

  it('removes its own d1_migrations row alone', async () => {
    await rollBack('0008_practice.sql')
    await rollBack('0007_trip_color.sql')
    await rollBack('0006_entry_done.sql')

    expect(await appliedMigrations()).toEqual([
      '0000_init.sql',
      '0001_accounts.sql',
      '0002_trips_entries.sql',
      '0003_chats.sql',
      '0004_transcriptions.sql',
      '0005_notices.sql',
    ])
  })
})

describe('rolling back the notices migration', () => {
  it('leaves the transcriptions schema and no notices table', async () => {
    await rollBack('0008_practice.sql')
    await rollBack('0007_trip_color.sql')
    await rollBack('0006_entry_done.sql')
    await rollBack('0005_notices.sql')

    expect((await appTables()).sort()).toEqual([
      'auth_sessions',
      'changes',
      'chat_messages',
      'chats',
      'entries',
      'settings',
      'sign_in_attempts',
      'transcriptions',
      'trips',
      'users',
    ])
  })

  it('removes its own d1_migrations row alone', async () => {
    await rollBack('0008_practice.sql')
    await rollBack('0007_trip_color.sql')
    await rollBack('0006_entry_done.sql')
    await rollBack('0005_notices.sql')

    expect(await appliedMigrations()).toEqual([
      '0000_init.sql',
      '0001_accounts.sql',
      '0002_trips_entries.sql',
      '0003_chats.sql',
      '0004_transcriptions.sql',
    ])
  })
})

describe('rolling back the transcriptions migration', () => {
  it('leaves the chats schema and no transcriptions table', async () => {
    await rollBack('0008_practice.sql')
    await rollBack('0007_trip_color.sql')
    await rollBack('0006_entry_done.sql')
    await rollBack('0005_notices.sql')
    await rollBack('0004_transcriptions.sql')

    expect((await appTables()).sort()).toEqual([
      'auth_sessions',
      'changes',
      'chat_messages',
      'chats',
      'entries',
      'settings',
      'sign_in_attempts',
      'trips',
      'users',
    ])
  })

  it('leaves no transcriptions index', async () => {
    await rollBack('0008_practice.sql')
    await rollBack('0007_trip_color.sql')
    await rollBack('0006_entry_done.sql')
    await rollBack('0005_notices.sql')
    await rollBack('0004_transcriptions.sql')

    const { results } = await env.DB.prepare(
      "select name from sqlite_master where type = 'index' and tbl_name = 'transcriptions'",
    ).all<{ name: string }>()
    expect(results).toEqual([])
  })

  it('removes its own d1_migrations row alone', async () => {
    await rollBack('0008_practice.sql')
    await rollBack('0007_trip_color.sql')
    await rollBack('0006_entry_done.sql')
    await rollBack('0005_notices.sql')
    await rollBack('0004_transcriptions.sql')

    expect(await appliedMigrations()).toEqual([
      '0000_init.sql',
      '0001_accounts.sql',
      '0002_trips_entries.sql',
      '0003_chats.sql',
    ])
  })
})

// The transcriptions table references users alone, so the chats rollback
// runs after it only to keep the order an operator would take.
describe('rolling back the chats migration', () => {
  it('leaves the calendar schema and no chat table', async () => {
    await rollBack('0008_practice.sql')
    await rollBack('0007_trip_color.sql')
    await rollBack('0006_entry_done.sql')
    await rollBack('0005_notices.sql')
    await rollBack('0004_transcriptions.sql')
    await rollBack('0003_chats.sql')

    expect((await appTables()).sort()).toEqual([
      'auth_sessions',
      'changes',
      'entries',
      'settings',
      'sign_in_attempts',
      'trips',
      'users',
    ])
  })

  it('leaves no chat index', async () => {
    await rollBack('0008_practice.sql')
    await rollBack('0007_trip_color.sql')
    await rollBack('0006_entry_done.sql')
    await rollBack('0005_notices.sql')
    await rollBack('0004_transcriptions.sql')
    await rollBack('0003_chats.sql')

    const { results } = await env.DB.prepare(
      "select name from sqlite_master where type = 'index' and (tbl_name in ('chats', 'chat_messages'))",
    ).all<{ name: string }>()
    expect(results).toEqual([])
  })

  it('removes its own d1_migrations row alone', async () => {
    await rollBack('0008_practice.sql')
    await rollBack('0007_trip_color.sql')
    await rollBack('0006_entry_done.sql')
    await rollBack('0005_notices.sql')
    await rollBack('0004_transcriptions.sql')
    await rollBack('0003_chats.sql')

    expect(await appliedMigrations()).toEqual([
      '0000_init.sql',
      '0001_accounts.sql',
      '0002_trips_entries.sql',
    ])
  })
})

// The chat tables reference trips, so the calendar rollback runs after the
// ones above it, as an operator rolling back in order would.
describe('rolling back the trips and entries migration', () => {
  it('leaves the accounts schema and no calendar table', async () => {
    await rollBack('0008_practice.sql')
    await rollBack('0007_trip_color.sql')
    await rollBack('0006_entry_done.sql')
    await rollBack('0005_notices.sql')
    await rollBack('0004_transcriptions.sql')
    await rollBack('0003_chats.sql')
    await rollBack('0002_trips_entries.sql')

    expect((await appTables()).sort()).toEqual([
      'auth_sessions',
      'settings',
      'sign_in_attempts',
      'users',
    ])
  })

  it('leaves no calendar index', async () => {
    await rollBack('0008_practice.sql')
    await rollBack('0007_trip_color.sql')
    await rollBack('0006_entry_done.sql')
    await rollBack('0005_notices.sql')
    await rollBack('0004_transcriptions.sql')
    await rollBack('0003_chats.sql')
    await rollBack('0002_trips_entries.sql')

    const { results } = await env.DB.prepare(
      "select name from sqlite_master where type = 'index' and (tbl_name in ('trips', 'entries', 'changes'))",
    ).all<{ name: string }>()
    expect(results).toEqual([])
  })

  it('removes its own d1_migrations row alone', async () => {
    await rollBack('0008_practice.sql')
    await rollBack('0007_trip_color.sql')
    await rollBack('0006_entry_done.sql')
    await rollBack('0005_notices.sql')
    await rollBack('0004_transcriptions.sql')
    await rollBack('0003_chats.sql')
    await rollBack('0002_trips_entries.sql')

    expect(await appliedMigrations()).toEqual([
      '0000_init.sql',
      '0001_accounts.sql',
    ])
  })
})

// The calendar tables reference users, so the accounts rollback runs after
// the one above it, as an operator rolling back in order would.
describe('rolling back the accounts migration', () => {
  it('leaves the users table alone', async () => {
    await rollBack('0008_practice.sql')
    await rollBack('0007_trip_color.sql')
    await rollBack('0006_entry_done.sql')
    await rollBack('0005_notices.sql')
    await rollBack('0004_transcriptions.sql')
    await rollBack('0003_chats.sql')
    await rollBack('0002_trips_entries.sql')
    await rollBack('0001_accounts.sql')

    expect(await appTables()).toEqual(['users'])
  })

  it('drops the sign-in, chat, and language columns from users', async () => {
    await rollBack('0008_practice.sql')
    await rollBack('0007_trip_color.sql')
    await rollBack('0006_entry_done.sql')
    await rollBack('0005_notices.sql')
    await rollBack('0004_transcriptions.sql')
    await rollBack('0003_chats.sql')
    await rollBack('0002_trips_entries.sql')
    await rollBack('0001_accounts.sql')

    expect(await columnsOf('users')).toEqual([
      'id',
      'username',
      'display_name',
      'role',
      'created_at',
    ])
  })

  it('removes its own d1_migrations row alone', async () => {
    await rollBack('0008_practice.sql')
    await rollBack('0007_trip_color.sql')
    await rollBack('0006_entry_done.sql')
    await rollBack('0005_notices.sql')
    await rollBack('0004_transcriptions.sql')
    await rollBack('0003_chats.sql')
    await rollBack('0002_trips_entries.sql')
    await rollBack('0001_accounts.sql')

    expect(await appliedMigrations()).toEqual(['0000_init.sql'])
  })
})

describe('rolling back every migration', () => {
  it('leaves no app table', async () => {
    await rollBackEverything()

    expect(await appTables()).toEqual([])
  })

  it('leaves d1_migrations empty', async () => {
    await rollBackEverything()

    expect(await appliedMigrations()).toEqual([])
  })
})

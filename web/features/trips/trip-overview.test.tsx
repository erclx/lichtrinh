import '@/i18n/setup'

import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'

import { applyLanguage } from '@/i18n/setup'
import { anEntry, aTrip } from '@/test/calendar'
import { aUser, fakeApi, json } from '@/test/fake-api'
import { renderRoute } from '@/test/render-route'

const entries = [
  anEntry({ id: 'entry-market', title: 'Flower market' }),
  anEntry({
    id: 'entry-boat',
    title: 'Night boat',
    startTime: '19:00',
    endTime: '21:00',
  }),
]

function serve() {
  fakeApi({
    'GET /auth/me': () => json(aUser()),
    'GET /trips/trip-river': () => json({ trip: aTrip(), entries }),
  })
}

interface SavedFile {
  name: string
  blob: Blob | undefined
}

/**
 * Stands in for the browser's save, which jsdom has none of, and keeps each
 * file the page hands over under the name it asks for.
 */
function fakeSaves() {
  const blobs = new Map<string, Blob>()
  const saved: SavedFile[] = []
  vi.spyOn(URL, 'createObjectURL').mockImplementation((blob) => {
    const href = `blob:invented-${blobs.size}`
    blobs.set(href, blob as Blob)
    return href
  })
  vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {})
  vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (
    this: HTMLAnchorElement,
  ) {
    saved.push({ name: this.download, blob: blobs.get(this.href) })
  })
  return saved
}

/** A share sheet taking files, keeping what it was handed or refusing. */
function fakeShareSheet(outcome: 'shares' | 'cancels') {
  const shared: File[] = []
  Object.assign(navigator, {
    canShare: (data: ShareData) => (data.files?.length ?? 0) > 0,
    share: (data: ShareData) => {
      if (outcome === 'cancels') {
        return Promise.reject(new DOMException('Cancelled', 'AbortError'))
      }
      shared.push(...(data.files ?? []))
      return Promise.resolve()
    },
  })
  return shared
}

beforeEach(async () => {
  // jsdom defines neither, so each needs a function to spy on.
  URL.createObjectURL ??= () => ''
  URL.revokeObjectURL ??= () => {}
  localStorage.clear()
  await applyLanguage('en')
})

afterEach(() => {
  vi.restoreAllMocks()
  Reflect.deleteProperty(navigator, 'canShare')
  Reflect.deleteProperty(navigator, 'share')
})

describe('TripOverview export', () => {
  it('downloads the trip as a calendar file named for it', async () => {
    serve()
    const saved = fakeSaves()
    const user = userEvent.setup()
    renderRoute('/trips/trip-river')

    await user.click(
      await screen.findByRole('button', { name: 'Export to phone calendar' }),
    )

    expect(saved.map((file) => file.name)).toEqual(['Trip to Sông Mây.ics'])
    expect(saved[0].blob?.type).toBe('text/calendar')
    const text = await saved[0].blob?.text()
    expect(text).toContain('SUMMARY:Flower market')
    expect(text).toContain('SUMMARY:Night boat')
    expect(await screen.findByText(/Trip to Sông Mây\.ics/)).toHaveAttribute(
      'role',
      'status',
    )
  })

  it('hands the file to the share sheet where it takes files', async () => {
    serve()
    const saved = fakeSaves()
    const shared = fakeShareSheet('shares')
    const user = userEvent.setup()
    renderRoute('/trips/trip-river')

    await user.click(
      await screen.findByRole('button', { name: 'Export to phone calendar' }),
    )

    expect(shared.map((file) => file.name)).toEqual(['Trip to Sông Mây.ics'])
    expect(await shared[0].text()).toContain('SUMMARY:Night boat')
    expect(saved).toEqual([])
  })

  it('saves nothing and says nothing when the share sheet is closed', async () => {
    serve()
    const saved = fakeSaves()
    fakeShareSheet('cancels')
    const user = userEvent.setup()
    renderRoute('/trips/trip-river')

    await user.click(
      await screen.findByRole('button', { name: 'Export to phone calendar' }),
    )

    expect(saved).toEqual([])
    expect(screen.queryByText(/Trip to Sông Mây\.ics/)).not.toBeInTheDocument()
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  })
})

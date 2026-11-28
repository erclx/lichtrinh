import '@/i18n/setup'

import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen } from '@testing-library/react'

import { calendarKeys } from '@/calendar-data/queries'
import { TripLine } from '@/features/chat/trip-line'
import { applyLanguage } from '@/i18n/setup'
import { aTrip } from '@/test/calendar'
import { fakeApi, json } from '@/test/fake-api'

function renderLine(tripId: string) {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  })
  render(
    <QueryClientProvider client={client}>
      <TripLine tripId={tripId} />
    </QueryClientProvider>,
  )
  return client
}

const river = aTrip({ id: 'trip-river', name: 'Trip to Sông Mây' })
const hills = aTrip({ id: 'trip-hills', name: 'A week on Đồi Sương' })

beforeEach(async () => {
  await applyLanguage('en')
})

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('TripLine', () => {
  it("names the chat's own trip among several", async () => {
    fakeApi({ 'GET /trips': () => json({ trips: [river, hills] }) })

    renderLine('trip-hills')

    expect(await screen.findByText('A week on Đồi Sương')).toBeInTheDocument()
    expect(screen.getByText(/Chat about/)).toBeInTheDocument()
    expect(screen.queryByText('Trip to Sông Mây')).toBeNull()
  })

  it('shows nothing for a trip since deleted', async () => {
    fakeApi({ 'GET /trips': () => json({ trips: [river] }) })

    const client = renderLine('trip-gone')

    await vi.waitFor(() => {
      expect(client.getQueryData(calendarKeys.trips())).toBeDefined()
    })
    expect(screen.queryByText(/Chat about/)).toBeNull()
  })
})

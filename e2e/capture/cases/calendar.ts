import type { Page } from '@playwright/test'

import { DEMO_DAY } from '../../../scripts/seed'
import type { CaptureCase } from '../../capture-types'
import { atDemoInstantInTripZone, lightAndDark } from '../page-setup'

type View = 'day' | 'week' | 'month' | 'year'

function viewRoute(view: View, hide: string[] = []) {
  const search = new URLSearchParams({ view, date: DEMO_DAY.date })
  for (const id of hide) search.append('hide', id)
  return `/calendar?${search}`
}

/** One view of the Calendar tab over the seeded trips. */
function viewCases(view: View, hide: string[] = []): CaptureCase[] {
  return lightAndDark(
    `calendar-${view}`,
    viewRoute(view, hide),
    atDemoInstantInTripZone,
  )
}

// The harness has no hook after the load, so the page opens the Trips filter
// in the title row itself once it draws.
async function filterOpen(page: Page) {
  await atDemoInstantInTripZone(page)
  await page.addInitScript(() => {
    const timer = setInterval(() => {
      const trigger = document.querySelector<HTMLButtonElement>(
        'main [data-slot="dropdown-menu-trigger"]',
      )
      if (trigger === null) return
      clearInterval(timer)
      trigger.click()
    }, 50)
  })
}

// A mouse resting on Friday's free afternoon draws the add slot under it. The
// page sends the move itself, low in the visible hours so the slot shows.
async function weekSlot(page: Page) {
  await atDemoInstantInTripZone(page)
  await page.addInitScript(() => {
    const timer = setInterval(() => {
      const columns = document.querySelectorAll<HTMLLIElement>(
        'main ol.absolute > li',
      )
      const friday = columns[4]
      const scroller = friday?.closest('[class*="overflow-y"]')
      if (friday === undefined || scroller === null) return
      clearInterval(timer)
      const box = friday.getBoundingClientRect()
      const view = scroller.getBoundingClientRect()
      friday.dispatchEvent(
        new PointerEvent('pointermove', {
          bubbles: true,
          pointerType: 'mouse',
          clientX: box.left + box.width / 2,
          clientY: Math.max(box.top, view.top) + view.height * 0.6,
        }),
      )
    }, 100)
  })
}

export const CASES: CaptureCase[] = [
  ...viewCases('month'),
  ...viewCases('week'),
  ...viewCases('day'),
  // One trip hidden, so its bar is gone and the filter counts one fewer.
  ...viewCases('year', ['fixture-trip-island']),
  {
    section: 'calendar-filter',
    theme: 'default',
    route: viewRoute('month'),
    evidence: true,
    excludeViewports: ['768', '1536'],
    setup: filterOpen,
  },
  {
    section: 'calendar-week-slot',
    theme: 'default',
    route: viewRoute('week'),
    evidence: true,
    // The week draws hour columns from 768px, and the slot follows a mouse.
    excludeViewports: ['320', '390', '768'],
    setup: weekSlot,
  },
]

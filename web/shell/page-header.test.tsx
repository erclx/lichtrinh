import '@/i18n/setup'

import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import type { ComponentProps } from 'react'
import {
  createBrowserRouter,
  Link,
  RouterProvider,
  useNavigate,
} from 'react-router'

import { applyLanguage } from '@/i18n/setup'
import { PageHeader } from '@/shell/page-header'

type HeaderProps = ComponentProps<typeof PageHeader>

/** A form that replaces itself with the page on save, as the trip form does. */
function ReplacingForm() {
  const navigate = useNavigate()
  return (
    <button
      type="button"
      onClick={() => void navigate('/page', { replace: true })}
    >
      Save
    </button>
  )
}

/**
 * A page holding the header at `/page`, a parent it can fall back to, a
 * sibling that links in, and a form that replaces itself with the page. The
 * browser router keeps the history index Back reads, which a memory router
 * never writes.
 */
function renderHeader(props: HeaderProps, start: string) {
  window.history.replaceState(null, '', start)
  const router = createBrowserRouter([
    { path: '/page', element: <PageHeader {...props} /> },
    { path: '/parent', element: <h1>Parent</h1> },
    { path: '/elsewhere', element: <Link to="/page">Open the page</Link> },
    { path: '/form', element: <ReplacingForm /> },
  ])
  render(<RouterProvider router={router} />)
  return router
}

function stubWidth(desktop: boolean) {
  vi.stubGlobal('matchMedia', (query: string) => ({
    matches: desktop && query === '(min-width: 1024px)',
    addEventListener: () => undefined,
    removeEventListener: () => undefined,
  }))
}

beforeEach(async () => {
  await applyLanguage('en')
})

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('the title row', () => {
  it('carries the action after the title rather than on a row above it', () => {
    renderHeader(
      { title: 'Trips', action: <button type="button">New trip</button> },
      '/page',
    )

    const title = screen.getByRole('heading', { name: 'Trips' })
    const action = screen.getByRole('button', { name: 'New trip' })
    expect(
      title.compareDocumentPosition(action) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy()
  })

  it('shows no Back on a top-level page', () => {
    renderHeader({ title: 'Trips' }, '/page')

    expect(screen.queryByRole('link', { name: 'Back' })).not.toBeInTheDocument()
  })

  it('leads a drilled page with Back', () => {
    renderHeader({ title: 'Activity', backTo: '/parent' }, '/page')

    const title = screen.getByRole('heading', { name: 'Activity' })
    const back = screen.getByRole('link', { name: 'Back' })
    expect(
      back.compareDocumentPosition(title) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy()
  })
})

describe('Back', () => {
  it('goes back through the app history to where the page was opened', async () => {
    const user = userEvent.setup()
    const router = renderHeader(
      { title: 'Activity', backTo: '/parent' },
      '/elsewhere',
    )
    await user.click(screen.getByRole('link', { name: 'Open the page' }))

    await user.click(await screen.findByRole('link', { name: 'Back' }))

    expect(router.state.location.pathname).toBe('/elsewhere')
  })

  it('falls back to the parent when the page opened from a deep link', async () => {
    const user = userEvent.setup()
    const router = renderHeader(
      { title: 'Activity', backTo: '/parent' },
      '/page',
    )

    await user.click(screen.getByRole('link', { name: 'Back' }))

    expect(router.state.location.pathname).toBe('/parent')
  })

  it('falls back to the parent when the opening page was replaced', async () => {
    const user = userEvent.setup()
    const router = renderHeader(
      { title: 'Activity', backTo: '/parent' },
      '/form',
    )
    await user.click(screen.getByRole('button', { name: 'Save' }))

    await user.click(await screen.findByRole('link', { name: 'Back' }))

    expect(router.state.location.pathname).toBe('/parent')
  })

  it('hides from 1024 wide on a page the sidebar lists', () => {
    stubWidth(true)

    renderHeader(
      { title: 'Accounts', backTo: '/parent', inSidebar: true },
      '/page',
    )

    expect(screen.queryByRole('link', { name: 'Back' })).not.toBeInTheDocument()
  })

  it('shows below 1024 on a page the sidebar lists', () => {
    stubWidth(false)

    renderHeader(
      { title: 'Accounts', backTo: '/parent', inSidebar: true },
      '/page',
    )

    expect(screen.getByRole('link', { name: 'Back' })).toBeInTheDocument()
  })
})

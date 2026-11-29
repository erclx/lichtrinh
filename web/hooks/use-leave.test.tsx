import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { createBrowserRouter, Link, RouterProvider } from 'react-router'

import { historyDepth, useLeave } from '@/hooks/use-leave'

/** A form that leaves for the list on save, as the app's forms do. */
function Form({ steps = 1 }: { steps?: number }) {
  const leave = useLeave()
  return (
    <button type="button" onClick={() => leave('/list', steps)}>
      Save
    </button>
  )
}

/**
 * The list, an entry it opens, and the entry's form, under the browser router,
 * which keeps the history index the hook reads.
 */
function renderForm(start: string, steps?: number) {
  window.history.replaceState(null, '', start)
  const router = createBrowserRouter([
    { path: '/list', element: <Link to="/entry">Open the entry</Link> },
    { path: '/entry', element: <Link to="/form">Edit</Link> },
    { path: '/form', element: <Form steps={steps} /> },
  ])
  render(<RouterProvider router={router} />)
  return router
}

describe('useLeave', () => {
  it('steps back to the opener, so the opener sits in history once', async () => {
    const user = userEvent.setup()
    const router = renderForm('/entry')
    await user.click(screen.getByRole('link', { name: 'Edit' }))

    await user.click(await screen.findByRole('button', { name: 'Save' }))

    expect(router.state.location.pathname).toBe('/entry')
    expect(historyDepth()).toBe(0)
  })

  it('steps back past a page the save removed', async () => {
    const user = userEvent.setup()
    const router = renderForm('/list', 2)
    await user.click(screen.getByRole('link', { name: 'Open the entry' }))
    await user.click(await screen.findByRole('link', { name: 'Edit' }))

    await user.click(await screen.findByRole('button', { name: 'Save' }))

    expect(router.state.location.pathname).toBe('/list')
    expect(historyDepth()).toBe(0)
  })

  it('replaces a form opened from its address with the fallback', async () => {
    const user = userEvent.setup()
    const router = renderForm('/form')

    await user.click(screen.getByRole('button', { name: 'Save' }))

    expect(router.state.location.pathname).toBe('/list')
    expect(historyDepth()).toBe(0)
  })
})

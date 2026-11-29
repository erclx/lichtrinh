import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render } from '@testing-library/react'
import {
  createBrowserRouter,
  createMemoryRouter,
  RouterProvider,
} from 'react-router'

import { UndoProvider } from '@/components/undo-status'
import { routes } from '@/router'
import { SessionProvider } from '@/session/provider'

/**
 * Renders the whole route table at `path` as `app.tsx` does, with a fresh
 * cache that never retries or refreshes, so each test reads its own answers.
 * `browser` runs the browser router `app.tsx` builds, for a test reading the
 * history index that a memory router never writes.
 */
export function renderRoute(path: string, { browser = false } = {}) {
  const client = new QueryClient({
    defaultOptions: {
      queries: { retry: false, refetchInterval: false, staleTime: Infinity },
      mutations: { retry: false },
    },
  })
  if (browser) window.history.replaceState(null, '', path)
  const router = browser
    ? createBrowserRouter(routes)
    : createMemoryRouter(routes, { initialEntries: [path] })
  render(
    <SessionProvider>
      <QueryClientProvider client={client}>
        <UndoProvider>
          <RouterProvider router={router} />
        </UndoProvider>
      </QueryClientProvider>
    </SessionProvider>,
  )
  return { router, client }
}

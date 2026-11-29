import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render } from '@testing-library/react'
import {
  createBrowserRouter,
  createMemoryRouter,
  RouterProvider,
} from 'react-router'

import { UndoProvider } from '@/components/undo-status'
import { PracticeProvider } from '@/practice/practice-provider'
import { routes } from '@/router'
import { SessionProvider } from '@/session/provider'

/**
 * Renders the route table at `path` as `app.tsx` does, with a cache that
 * never retries. `browser` writes the history index, and `state` opens the
 * memory router's entry with it, as a reload keeps it.
 */
export function renderRoute(
  path: string,
  { browser = false, state }: { browser?: boolean; state?: unknown } = {},
) {
  const client = new QueryClient({
    defaultOptions: {
      queries: { retry: false, refetchInterval: false, staleTime: Infinity },
      mutations: { retry: false },
    },
  })
  if (browser) window.history.replaceState(null, '', path)
  const router = browser
    ? createBrowserRouter(routes)
    : createMemoryRouter(routes, {
        initialEntries: [
          state === undefined ? path : { pathname: path, state },
        ],
      })
  render(
    <SessionProvider>
      <QueryClientProvider client={client}>
        <PracticeProvider>
          <UndoProvider>
            <RouterProvider router={router} />
          </UndoProvider>
        </PracticeProvider>
      </QueryClientProvider>
    </SessionProvider>,
  )
  return { router, client }
}

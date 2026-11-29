import { PersistQueryClientProvider } from '@tanstack/react-query-persist-client'
import { createBrowserRouter, RouterProvider } from 'react-router'

import { createQueryClient } from '@/calendar-data/query-client'
import { UndoProvider } from '@/components/undo-status'
import { calendarPersistOptions, clearCalendarCache } from '@/offline/persist'
import { PracticeProvider } from '@/practice/practice-provider'
import { routes } from '@/router'
import { SessionProvider } from '@/session/provider'

// Created once outside the tree, as a data router must be.
const router = createBrowserRouter(routes)
const queryClient = createQueryClient()
const persistOptions = calendarPersistOptions()
const forgetPlan = () => clearCalendarCache(queryClient)

export function App() {
  return (
    <SessionProvider onSignedOut={forgetPlan}>
      <PersistQueryClientProvider
        client={queryClient}
        persistOptions={persistOptions}
      >
        <PracticeProvider>
          <UndoProvider>
            <RouterProvider router={router} />
          </UndoProvider>
        </PracticeProvider>
      </PersistQueryClientProvider>
    </SessionProvider>
  )
}

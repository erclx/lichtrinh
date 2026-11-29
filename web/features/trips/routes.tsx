import type { RouteObject } from 'react-router'

import { TripEdit } from '@/features/trips/trip-edit'
import { TripForm } from '@/features/trips/trip-form'
import { TripList } from '@/features/trips/trip-list'
import { TripOverview } from '@/features/trips/trip-overview'

export const routes: RouteObject[] = [
  { path: 'trips', element: <TripList /> },
  { path: 'trips/new', element: <TripForm /> },
  { path: 'trips/:tripId', element: <TripOverview /> },
  { path: 'trips/:tripId/edit', element: <TripEdit /> },
]

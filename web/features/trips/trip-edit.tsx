import type { Entry } from '@shared/entries.ts'
import type { Trip } from '@shared/trips.ts'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, useNavigate, useParams } from 'react-router'

import { useDeleteTrip } from '@/calendar-data/mutations'
import { useTrip } from '@/calendar-data/queries'
import { LoadFailed } from '@/components/load-failed'
import { Button, buttonVariants } from '@/components/ui/button'
import { useOfferUndo } from '@/components/undo-context'
import { TripConfirm } from '@/features/trips/trip-confirm'
import { TripForm } from '@/features/trips/trip-form'
import { ApiFailure } from '@/lib/api'
import { cn } from '@/lib/utils'
import { PageHeader } from '@/shell/page-header'

/** The edit form's Delete, confirming with the trip's name and entry count. */
function DeleteTrip({ trip, entries }: { trip: Trip; entries: Entry[] }) {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const offerUndo = useOfferUndo()
  const remove = useDeleteTrip()
  const [open, setOpen] = useState(false)

  function onConfirm() {
    if (remove.isPending) return
    remove.mutate(
      { id: trip.id, version: trip.version },
      {
        onSuccess: ({ changeId }) => {
          offerUndo(t('undo.deleted', { title: trip.name }), changeId)
          setOpen(false)
          void navigate('/trips', { replace: true })
        },
      },
    )
  }

  const failure =
    remove.error instanceof ApiFailure && remove.error.code === 'network'
      ? t('errors.network')
      : t('errors.generic')

  return (
    <>
      <Button
        type="button"
        variant="ghost"
        onClick={() => setOpen(true)}
        className="text-foreground"
      >
        {t('trips.delete')}
      </Button>
      <TripConfirm
        open={open}
        title={t('trips.deleteTitle', { name: trip.name })}
        body={
          entries.length > 0
            ? t('trips.deleteBody', { count: entries.length })
            : t('trips.deleteBodyEmpty')
        }
        confirm={t('entries.delete')}
        cancel={t('entries.keep')}
        pending={t('entries.deleting')}
        isPending={remove.isPending}
        error={remove.isError ? failure : null}
        onConfirm={onConfirm}
        onClose={() => {
          remove.reset()
          setOpen(false)
        }}
      />
    </>
  )
}

/** The trip's own fields to change, with Delete at the foot. */
export function TripEdit() {
  const { t } = useTranslation()
  const { tripId } = useParams()
  const query = useTrip(tripId)
  const backTo = `/trips/${encodeURIComponent(tripId ?? '')}`

  if (query.isPending) {
    return (
      <>
        <PageHeader title={t('trips.editTrip')} backTo={backTo} />
        <p role="status" className="text-base text-muted-foreground">
          {t('shell.loading')}
        </p>
      </>
    )
  }

  if (query.isError && query.data === undefined) {
    const missing =
      query.error instanceof ApiFailure && query.error.code === 'not_found'
    return (
      <>
        <PageHeader title={t('trips.editTrip')} backTo="/trips" />
        {missing ? (
          <div className="flex flex-col items-start gap-5">
            <p className="text-base text-muted-foreground">
              {t('trips.notFound')}
            </p>
            <Link to="/trips" className={cn(buttonVariants())}>
              {t('trips.allTrips')}
            </Link>
          </div>
        ) : (
          <LoadFailed
            message={t('day.loadFailed')}
            error={query.error}
            onRetry={() => void query.refetch()}
          />
        )}
      </>
    )
  }

  const { trip, entries } = query.data
  return (
    <TripForm
      key={trip.id}
      editing={{ trip, entries }}
      footer={<DeleteTrip trip={trip} entries={entries} />}
    />
  )
}

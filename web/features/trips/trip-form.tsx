import type { Entry } from '@shared/entries.ts'
import { nowInZone } from '@shared/trip-time.ts'
import type { Trip } from '@shared/trips.ts'
import {
  type FormEvent,
  type ReactNode,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
} from 'react'
import { useTranslation } from 'react-i18next'
import { useNavigate } from 'react-router'

import { useCreateTrip, useUpdateTrip } from '@/calendar-data/mutations'
import { useTrips } from '@/calendar-data/queries'
import { DateRangeSheet } from '@/components/date-range-sheet'
import { SaveError } from '@/components/save-error'
import { SheetList } from '@/components/sheet-list'
import { Button } from '@/components/ui/button'
import { FieldError } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { useOfferUndo } from '@/components/undo-context'
import { TripConfirm } from '@/features/trips/trip-confirm'
import {
  currencyOptions,
  deviceZone,
  suggestedZone,
  zoneOptions,
} from '@/features/trips/zone-options'
import { useLanguage } from '@/i18n/use-language'
import { ApiFailure } from '@/lib/api'
import { PageHeader } from '@/shell/page-header'

const nameLimit = 80

interface FieldErrors {
  name?: 'required' | 'tooLong'
  dates?: 'required' | 'outside'
  zone?: 'required'
  currency?: 'hasCosts'
}

interface TripFormProps {
  /** The trip to edit with its live entries, left out for a new trip. */
  editing?: { trip: Trip; entries: Entry[] }
  /** What sits under the save, such as the edit form's Delete. */
  footer?: ReactNode
}

// The family plans from Vietnam, so a first trip starts in dong and dollars,
// and every later one starts on the latest trip's pair.
function currencyDefaults(trips: Trip[] | undefined) {
  const latest = trips?.reduce<Trip | undefined>(
    (last, trip) =>
      last === undefined || trip.startsOn > last.startsOn ? trip : last,
    undefined,
  )
  return {
    currency: latest?.currency ?? 'VND',
    homeCurrency: latest?.homeCurrency ?? 'USD',
  }
}

// A refusal naming a field shows under that field, and anything else shows
// in the card under the form.
function fieldOfRefusal(error: unknown): FieldErrors | null {
  if (!(error instanceof ApiFailure)) return null
  if (error.code === 'entries_outside_range') return { dates: 'outside' }
  if (error.code === 'currency_has_costs') return { currency: 'hasCosts' }
  return null
}

type TripFields = Pick<
  Trip,
  'name' | 'startsOn' | 'endsOn' | 'timeZone' | 'currency' | 'homeCurrency'
>

// Only what this person changed, so a save after a conflict keeps the
// fields someone else changed in the meantime.
function changedFields(request: TripFields, opened: Trip): Partial<TripFields> {
  const keys = Object.keys(request) as (keyof TripFields)[]
  return Object.fromEntries(
    keys
      .filter((key) => request[key] !== opened[key])
      .map((key) => [key, request[key]]),
  )
}

/** The New trip form, and the same fields filled in to edit a trip. */
export function TripForm({ editing, footer }: TripFormProps) {
  const { t } = useTranslation()
  const language = useLanguage()
  const navigate = useNavigate()
  const offerUndo = useOfferUndo()
  const ids = useId()
  const trips = useTrips()
  const create = useCreateTrip()
  const update = useUpdateTrip()
  const save = editing === undefined ? create : update
  // The trip as the form opened on it, which a save compares against.
  const [original] = useState(() => editing?.trip)
  // Kept for the form's life, so a retry after a lost answer reuses it.
  const [id] = useState(() => crypto.randomUUID())
  const [name, setName] = useState(original?.name ?? '')
  const [dates, setDates] = useState<{ from: string; to: string } | null>(
    original === undefined
      ? null
      : { from: original.startsOn, to: original.endsOn },
  )
  // Empty until picked, since a wrong clock silently shifts every entry.
  const [zone, setZone] = useState<string | null>(original?.timeZone ?? null)
  const [currency, setCurrency] = useState<string | null>(
    original?.currency ?? null,
  )
  const [homeCurrency, setHomeCurrency] = useState<string | null>(
    original?.homeCurrency ?? null,
  )
  const [errors, setErrors] = useState<FieldErrors>({})
  const [warning, setWarning] = useState(false)
  // The zone the warning was accepted for, so a later pick warns again.
  const [acceptedZone, setAcceptedZone] = useState<string | null>(null)
  // A new object per refused submit, so the same refusal twice still moves focus.
  const [refused, setRefused] = useState<object | null>(null)
  const formRef = useRef<HTMLFormElement>(null)
  const saveErrorRef = useRef<HTMLDivElement>(null)

  const [opened] = useState(() => new Date())
  const zones = useMemo(
    () => zoneOptions(language, opened, original?.timeZone),
    [language, opened, original?.timeZone],
  )
  const currencies = useMemo(() => currencyOptions(language), [language])
  const defaults = currencyDefaults(trips.data)
  const chosenCurrency = currency ?? defaults.currency
  const chosenHome = homeCurrency ?? defaults.homeCurrency
  const suggestion =
    zone === null ? suggestedZone(chosenCurrency, zones) : undefined
  const entryCount = editing?.entries.length ?? 0
  const rezones =
    original !== undefined && zone !== original.timeZone && entryCount > 0

  function nameError(value: string): FieldErrors['name'] {
    if (value === '') return 'required'
    return value.length > nameLimit ? 'tooLong' : undefined
  }

  function onRefused(error: Error) {
    setWarning(false)
    const field = fieldOfRefusal(error)
    if (field === null) return
    setErrors((current) => ({ ...current, ...field }))
    setRefused({})
  }

  function send(fields: {
    name: string
    dates: { from: string; to: string }
    zone: string
  }) {
    const request = {
      name: fields.name,
      startsOn: fields.dates.from,
      endsOn: fields.dates.to,
      timeZone: fields.zone,
      currency: chosenCurrency,
      homeCurrency: chosenHome,
    }
    if (editing === undefined) {
      create.mutate(
        { id, ...request },
        {
          onSuccess: ({ trip, changeId }) => {
            offerUndo(t('undo.created', { title: trip.name }), changeId)
            void navigate(`/trips/${encodeURIComponent(trip.id)}`, {
              replace: true,
            })
          },
        },
      )
      return
    }
    const changed =
      original === undefined ? request : changedFields(request, original)
    if (Object.keys(changed).length === 0) {
      void navigate(`/trips/${encodeURIComponent(editing.trip.id)}`, {
        replace: true,
      })
      return
    }
    // The latest read's version, so a retry after a conflict saves.
    update.mutate(
      { id: editing.trip.id, version: editing.trip.version, ...changed },
      {
        onSuccess: ({ trip, changeId }) => {
          offerUndo(t('undo.saved', { title: trip.name }), changeId)
          void navigate(`/trips/${encodeURIComponent(trip.id)}`, {
            replace: true,
          })
        },
        onError: onRefused,
      },
    )
  }

  function onSubmit(event?: FormEvent, accepted = acceptedZone) {
    event?.preventDefault()
    if (save.isPending) return
    const trimmed = name.trim()
    const next: FieldErrors = {
      name: nameError(trimmed),
      dates: dates === null ? 'required' : undefined,
      zone: zone === null ? 'required' : undefined,
    }
    setErrors(next)
    if (dates === null || zone === null || next.name !== undefined) {
      setRefused({})
      return
    }
    if (rezones && accepted !== zone) {
      update.reset()
      setWarning(true)
      return
    }
    send({ name: trimmed, dates, zone })
  }

  // The fields take their invalid state on render, so focus moves after it.
  useEffect(() => {
    if (refused === null) return
    formRef.current
      ?.querySelector<HTMLElement>('[aria-invalid="true"]')
      ?.focus()
  }, [refused])

  const saveFailure = (() => {
    if (!(save.error instanceof ApiFailure)) return t('entries.notSavedGeneric')
    if (save.error.code === 'network') return t('entries.notSavedNetwork')
    if (save.error.code === 'edit_conflict') return t('trips.editConflict')
    return t('entries.notSavedGeneric')
  })()
  const showSaveError =
    save.isError && fieldOfRefusal(save.error) === null && !warning

  // The card mounts with the failure, so focus moves once it is there.
  useEffect(() => {
    if (showSaveError) saveErrorRef.current?.focus()
  }, [showSaveError, save.error])

  const tripPath =
    original === undefined
      ? '/trips'
      : `/trips/${encodeURIComponent(original.id)}`
  const saveLabel =
    editing === undefined
      ? save.isPending
        ? t('trips.creating')
        : t('trips.create')
      : save.isPending
        ? t('trips.saving')
        : t('trips.save')

  return (
    <>
      <PageHeader
        title={editing === undefined ? t('trips.newTrip') : t('trips.editTrip')}
        backTo={tripPath}
      />
      <form
        ref={formRef}
        noValidate
        onSubmit={onSubmit}
        className="flex flex-col gap-5"
      >
        <div className="flex flex-col gap-2">
          <Label htmlFor={`${ids}-name`}>{t('trips.name')}</Label>
          <Input
            id={`${ids}-name`}
            autoComplete="off"
            value={name}
            onChange={(event) => {
              setName(event.target.value)
              if (nameError(event.target.value.trim()) === undefined) {
                setErrors((current) => ({ ...current, name: undefined }))
              }
            }}
            aria-invalid={errors.name !== undefined}
            aria-describedby={
              errors.name !== undefined ? `${ids}-name-error` : undefined
            }
          />
          {errors.name !== undefined && (
            <FieldError id={`${ids}-name-error`}>
              {t(
                errors.name === 'tooLong'
                  ? 'trips.nameTooLong'
                  : 'trips.nameRequired',
              )}
            </FieldError>
          )}
        </div>

        <div className="flex flex-col gap-2">
          <DateRangeSheet
            from={dates?.from ?? null}
            to={dates?.to ?? null}
            today={nowInZone(opened, zone ?? deviceZone()).date}
            onChange={(range) => {
              setDates(range)
              setErrors((current) => ({ ...current, dates: undefined }))
            }}
            invalid={errors.dates !== undefined}
            describedBy={
              errors.dates !== undefined ? `${ids}-dates-error` : undefined
            }
          />
          {errors.dates !== undefined && (
            <FieldError id={`${ids}-dates-error`}>
              {t(
                errors.dates === 'outside'
                  ? 'trips.entriesOutside'
                  : 'trips.datesRequired',
              )}
            </FieldError>
          )}
        </div>

        <div className="grid gap-3 min-[480px]:grid-cols-2">
          <div className="flex flex-col gap-2">
            <SheetList
              label={t('trips.tripCurrency')}
              value={chosenCurrency}
              options={currencies}
              onChange={(next) => {
                setCurrency(next)
                setErrors((current) => ({ ...current, currency: undefined }))
              }}
              filterable
              invalid={errors.currency !== undefined}
              describedBy={
                errors.currency !== undefined
                  ? `${ids}-currency-error`
                  : undefined
              }
            />
            {errors.currency !== undefined && (
              <FieldError id={`${ids}-currency-error`}>
                {t('trips.currencyHasCosts')}
              </FieldError>
            )}
          </div>
          <SheetList
            label={t('trips.homeCurrency')}
            value={chosenHome}
            options={currencies}
            onChange={setHomeCurrency}
            filterable
          />
        </div>

        <div className="flex flex-col gap-2">
          <SheetList
            label={t('trips.zone')}
            value={zone ?? ''}
            options={zones}
            onChange={(next) => {
              setZone(next)
              setErrors((current) => ({ ...current, zone: undefined }))
            }}
            placeholder={t('trips.zonePlaceholder')}
            filterable
            invalid={errors.zone !== undefined}
            describedBy={
              errors.zone !== undefined ? `${ids}-zone-error` : undefined
            }
          />
          {errors.zone !== undefined && (
            <FieldError id={`${ids}-zone-error`}>
              {t('trips.zoneRequired')}
            </FieldError>
          )}
          {suggestion !== undefined && (
            <button
              type="button"
              onClick={() => {
                setZone(suggestion.value)
                setErrors((current) => ({ ...current, zone: undefined }))
              }}
              className="min-h-target max-w-full self-start rounded-3xl bg-muted px-4 py-2 text-left text-sm font-extrabold outline-none focus-visible:ring-3 focus-visible:ring-ring/50 active:translate-y-px [@media(hover:hover)]:hover:bg-border"
            >
              {t('trips.zoneSuggestion', {
                currency: chosenCurrency,
                zone: suggestion.label,
              })}
            </button>
          )}
          <p className="text-sm text-muted-foreground">{t('trips.zoneHint')}</p>
        </div>

        {showSaveError && (
          <SaveError
            ref={saveErrorRef}
            message={saveFailure}
            onRetry={() => onSubmit()}
          />
        )}

        <Button type="submit" aria-disabled={save.isPending}>
          {saveLabel}
        </Button>
        {footer}
      </form>

      <TripConfirm
        open={warning}
        title={t('trips.rezoneTitle')}
        body={t('trips.rezoneBody', { count: entryCount })}
        confirm={t('trips.saveAnyway')}
        cancel={t('trips.keepEditing')}
        pending={t('trips.saving')}
        isPending={update.isPending}
        error={null}
        onConfirm={() => {
          setAcceptedZone(zone)
          onSubmit(undefined, zone)
        }}
        onClose={() => setWarning(false)}
      />
    </>
  )
}

import { nowInZone } from '@shared/trip-time.ts'
import type { Trip } from '@shared/trips.ts'
import {
  type FormEvent,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
} from 'react'
import { useTranslation } from 'react-i18next'
import { useNavigate } from 'react-router'

import { useCreateTrip } from '@/calendar-data/mutations'
import { useTrips } from '@/calendar-data/queries'
import { DateRangeSheet } from '@/components/date-range-sheet'
import { SaveError } from '@/components/save-error'
import { SheetList } from '@/components/sheet-list'
import { Button } from '@/components/ui/button'
import { FieldError } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { useOfferUndo } from '@/components/undo-context'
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
  dates?: 'required'
  zone?: 'required'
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

export function TripForm() {
  const { t } = useTranslation()
  const language = useLanguage()
  const navigate = useNavigate()
  const offerUndo = useOfferUndo()
  const ids = useId()
  const trips = useTrips()
  const create = useCreateTrip()
  // Kept for the form's life, so a retry after a lost answer reuses it.
  const [id] = useState(() => crypto.randomUUID())
  const [name, setName] = useState('')
  const [dates, setDates] = useState<{ from: string; to: string } | null>(null)
  // Empty until picked, since a wrong clock silently shifts every entry.
  const [zone, setZone] = useState<string | null>(null)
  const [currency, setCurrency] = useState<string | null>(null)
  const [homeCurrency, setHomeCurrency] = useState<string | null>(null)
  const [errors, setErrors] = useState<FieldErrors>({})
  // A new object per refused submit, so the same refusal twice still moves focus.
  const [refused, setRefused] = useState<object | null>(null)
  const formRef = useRef<HTMLFormElement>(null)
  const saveErrorRef = useRef<HTMLDivElement>(null)

  const [opened] = useState(() => new Date())
  const zones = useMemo(() => zoneOptions(language, opened), [language, opened])
  const currencies = useMemo(() => currencyOptions(language), [language])
  const defaults = currencyDefaults(trips.data)
  const chosenCurrency = currency ?? defaults.currency
  const chosenHome = homeCurrency ?? defaults.homeCurrency
  const suggestion =
    zone === null ? suggestedZone(chosenCurrency, zones) : undefined

  function nameError(value: string): FieldErrors['name'] {
    if (value === '') return 'required'
    return value.length > nameLimit ? 'tooLong' : undefined
  }

  function onSubmit(event?: FormEvent) {
    event?.preventDefault()
    if (create.isPending) return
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
    create.mutate(
      {
        id,
        name: trimmed,
        startsOn: dates.from,
        endsOn: dates.to,
        timeZone: zone,
        currency: chosenCurrency,
        homeCurrency: chosenHome,
      },
      {
        onSuccess: ({ trip, changeId }) => {
          offerUndo(t('undo.created', { title: trip.name }), changeId)
          void navigate(`/trips/${encodeURIComponent(trip.id)}`, {
            replace: true,
          })
        },
      },
    )
  }

  // The fields take their invalid state on render, so focus moves after it.
  useEffect(() => {
    if (refused === null) return
    formRef.current
      ?.querySelector<HTMLElement>('[aria-invalid="true"]')
      ?.focus()
  }, [refused])

  // The card mounts with the failure, so focus moves once it is there.
  useEffect(() => {
    if (create.error !== null) saveErrorRef.current?.focus()
  }, [create.error])

  const saveFailure =
    create.error instanceof ApiFailure && create.error.code === 'network'
      ? t('entries.notSavedNetwork')
      : t('entries.notSavedGeneric')

  return (
    <>
      <PageHeader title={t('trips.newTrip')} backTo="/trips" />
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
              {t('trips.datesRequired')}
            </FieldError>
          )}
        </div>

        <div className="grid gap-3 min-[480px]:grid-cols-2">
          <SheetList
            label={t('trips.tripCurrency')}
            value={chosenCurrency}
            options={currencies}
            onChange={setCurrency}
            filterable
          />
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

        {create.isError && (
          <SaveError
            ref={saveErrorRef}
            message={saveFailure}
            onRetry={() => onSubmit()}
          />
        )}

        <Button type="submit" aria-disabled={create.isPending}>
          {create.isPending ? t('trips.creating') : t('trips.create')}
        </Button>
      </form>
    </>
  )
}

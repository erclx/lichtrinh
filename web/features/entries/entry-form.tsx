import { Toggle } from '@base-ui/react/toggle'
import { ToggleGroup } from '@base-ui/react/toggle-group'
import { type EntryKind, entryKind } from '@shared/changes.ts'
import type { Entry } from '@shared/entries.ts'
import { clockTime, localDate } from '@shared/trip-time.ts'
import type { Trip } from '@shared/trips.ts'
import { type FormEvent, useEffect, useId, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useParams, useSearchParams } from 'react-router'
import { z } from 'zod'

import { useCreateEntry, useUpdateEntry } from '@/calendar-data/mutations'
import { useEntry, useTrip } from '@/calendar-data/queries'
import { DeleteSheet } from '@/components/delete-sheet'
import { KindGlyph } from '@/components/kind-icons'
import { kindLabelKey, kindTone } from '@/components/kinds'
import { LoadFailed } from '@/components/load-failed'
import { SaveError } from '@/components/save-error'
import { SheetList } from '@/components/sheet-list'
import { Button } from '@/components/ui/button'
import { FieldError } from '@/components/ui/field'
import { Label } from '@/components/ui/label'
import { useOfferUndo } from '@/components/undo-context'
import { costText, parseCost } from '@/features/entries/cost'
import { FormRow, FormRows, rowFieldClass } from '@/features/entries/form-rows'
import { LengthPicker } from '@/features/entries/length-picker'
import { endFor, startTimes } from '@/features/entries/lengths'
import { type Prefill, prefillFor } from '@/features/entries/prefill'
import { TimeWheel } from '@/features/entries/time-wheel'
import { useLeave } from '@/hooks/use-leave'
import { formatCardDate, formatTime } from '@/i18n/format'
import { useLanguage } from '@/i18n/use-language'
import { ApiFailure } from '@/lib/api'
import { datesBetween } from '@/lib/trip-days'
import { cn } from '@/lib/utils'
import { PageHeader } from '@/shell/page-header'

const titleLimit = 120
// The last Starts row, opening the wheels rather than naming a time.
const customStart = 'custom'
const dayMs = 86_400_000

interface FieldErrors {
  title?: 'required' | 'tooLong'
  cost?: 'invalid'
}

function addDays(date: string, days: number) {
  return new Date(Date.parse(`${date}T00:00:00Z`) + days * dayMs)
    .toISOString()
    .slice(0, 10)
}

function lengthOf(entry: Entry) {
  const start = Date.parse(`${entry.startsOn}T${entry.startTime}:00Z`)
  const end = Date.parse(`${entry.endsOn}T${entry.endTime}:00Z`)
  return Math.round((end - start) / 60_000)
}

// The assistant can set any start, and an edit must not drop it.
function startOptions(current: string) {
  return startTimes.includes(current)
    ? startTimes
    : [...startTimes, current].sort()
}

function dayPathOf(tripId: string, date: string) {
  return `/trips/${encodeURIComponent(tripId)}/days/${date}`
}

interface EntryFormProps {
  trip: Trip
  /** The day the form opens on, which its Day row can move inside the trip. */
  date: string
  /** The entry being edited, or undefined when adding. */
  initial?: Entry
  /** The day's entries, which the add prefill reads. */
  dayEntries: Entry[]
  /** A start or length the address asked an add to open on. */
  ask?: Partial<Prefill>
  /** Reads the entry again after a stale save, for its new version. */
  onReload?: () => Promise<Entry | undefined>
}

/**
 * Add and edit share this form, grouped rows in the order name, day, kind,
 * start, length, cost, and notes, with Delete in its own group below Save.
 * Starts takes the sheet list or the wheels, and How long the chips or the
 * steppers. A failed save keeps every field as typed.
 */
export function EntryForm({
  trip,
  date,
  initial,
  dayEntries,
  ask,
  onReload,
}: EntryFormProps) {
  const { t } = useTranslation()
  const language = useLanguage()
  const leave = useLeave()
  const offerUndo = useOfferUndo()
  const ids = useId()
  const create = useCreateEntry()
  const update = useUpdateEntry()
  const [prefill] = useState(() => prefillFor(dayEntries, ask))
  // Kept for the form's life, so a retry after a lost answer reuses it.
  const [id] = useState(() => initial?.id ?? crypto.randomUUID())
  const [version, setVersion] = useState(initial?.version ?? 1)
  const [title, setTitle] = useState(initial?.title ?? '')
  const [startsOn, setStartsOn] = useState(date)
  const [kind, setKind] = useState<EntryKind | null>(initial?.kind ?? null)
  const [startTime, setStartTime] = useState(
    initial?.startTime ?? prefill.startTime,
  )
  // An entry off the half hour opens on the wheels, so its minute shows.
  const [exactStart, setExactStart] = useState(
    () => !startTimes.includes(initial?.startTime ?? prefill.startTime),
  )
  const [minutes, setMinutes] = useState(
    initial === undefined ? prefill.minutes : lengthOf(initial),
  )
  const [cost, setCost] = useState(
    initial?.costMinor == null
      ? ''
      : costText(initial.costMinor, trip.currency, language),
  )
  // A cost reads by the marks it was typed in, even after a language switch.
  const [costLanguage, setCostLanguage] = useState(language)
  const [notes, setNotes] = useState(initial?.notes ?? '')
  const [errors, setErrors] = useState<FieldErrors>({})
  const [failure, setFailure] = useState<string | null>(null)
  const [deleting, setDeleting] = useState(false)
  const titleRef = useRef<HTMLInputElement>(null)
  const costRef = useRef<HTMLInputElement>(null)
  const failureRef = useRef<HTMLDivElement>(null)
  const pending = create.isPending || update.isPending
  const end = endFor(startTime, minutes)
  const kindLabelId = `${ids}-kind`

  useEffect(() => {
    if (failure !== null) failureRef.current?.focus()
  }, [failure])

  function titleError(value: string): FieldErrors['title'] {
    if (value === '') return 'required'
    return value.length > titleLimit ? 'tooLong' : undefined
  }

  async function onFailed(error: Error) {
    if (error instanceof ApiFailure && error.code === 'edit_conflict') {
      const fresh = await onReload?.()
      if (fresh !== undefined) setVersion(fresh.version)
      setFailure(t('entries.editConflict'))
      return
    }
    setFailure(
      t(
        error instanceof ApiFailure && error.code === 'network'
          ? 'entries.notSavedNetwork'
          : 'entries.notSavedGeneric',
      ),
    )
  }

  function onSubmit(event?: FormEvent) {
    event?.preventDefault()
    if (pending) return
    const trimmed = title.trim()
    const parsed = parseCost(cost, trip.currency, costLanguage)
    const next: FieldErrors = {
      title: titleError(trimmed),
      cost: parsed.ok ? undefined : 'invalid',
    }
    setErrors(next)
    if (next.title !== undefined) return titleRef.current?.focus()
    if (!parsed.ok) return costRef.current?.focus()
    setFailure(null)
    const fields = {
      title: trimmed,
      notes: notes.trim() === '' ? null : notes,
      kind,
      startTime,
      startsOn,
      endsOn: addDays(startsOn, end.daysLater),
      endTime: end.time,
      costMinor: parsed.minor,
    }
    if (initial === undefined) {
      create.mutate(
        { id, tripId: trip.id, ...fields },
        {
          onSuccess: ({ entry, changeId }) => {
            offerUndo(t('undo.added', { title: entry.title }), changeId)
            leave(dayPathOf(trip.id, startsOn))
          },
          onError: (error) => void onFailed(error),
        },
      )
      return
    }
    update.mutate(
      { id, version, ...fields },
      {
        onSuccess: ({ entry, changeId }) => {
          offerUndo(t('undo.saved', { title: entry.title }), changeId)
          leave(`/entries/${encodeURIComponent(entry.id)}`)
        },
        onError: (error) => void onFailed(error),
      },
    )
  }

  const backTo =
    initial === undefined
      ? dayPathOf(trip.id, date)
      : `/entries/${encodeURIComponent(initial.id)}`

  return (
    <>
      <PageHeader
        title={t(
          initial === undefined ? 'entries.addTitle' : 'entries.editTitle',
        )}
        backTo={backTo}
      />
      <form noValidate onSubmit={onSubmit} className="flex flex-col gap-5">
        <FormRows>
          <FormRow invalid={errors.title !== undefined}>
            <Label
              htmlFor={`${ids}-title`}
              className="shrink-0 text-base font-extrabold"
            >
              {t('entries.what')}
            </Label>
            <input
              ref={titleRef}
              id={`${ids}-title`}
              autoComplete="off"
              placeholder={t('entries.whatHint')}
              value={title}
              onChange={(event) => {
                setTitle(event.target.value)
                if (titleError(event.target.value.trim()) === undefined) {
                  setErrors((current) => ({ ...current, title: undefined }))
                }
              }}
              aria-invalid={errors.title !== undefined}
              aria-describedby={
                errors.title === undefined ? undefined : `${ids}-title-error`
              }
              className={rowFieldClass}
            />
            {errors.title !== undefined && (
              <FieldError id={`${ids}-title-error`} className="basis-full pb-1">
                {t(
                  errors.title === 'tooLong'
                    ? 'entries.titleTooLong'
                    : 'entries.titleRequired',
                )}
              </FieldError>
            )}
          </FormRow>

          <SheetList
            variant="row"
            label={t('entries.day')}
            caption={trip.name}
            value={startsOn}
            options={datesBetween(trip.startsOn, trip.endsOn).map((day) => ({
              value: day,
              label: formatCardDate(day, language),
            }))}
            onChange={setStartsOn}
          />

          <FormRow stacked>
            <span id={kindLabelId} className="font-extrabold">
              {t('entries.kind')}
            </span>
            <ToggleGroup
              aria-labelledby={kindLabelId}
              value={kind === null ? [] : [kind]}
              onValueChange={([next]) => {
                const parsed = entryKind.safeParse(next)
                setKind(parsed.success ? parsed.data : null)
              }}
              className="flex flex-wrap gap-2 pb-1"
            >
              {entryKind.options.map((option) => (
                <Toggle
                  key={option}
                  value={option}
                  className={cn(
                    'inline-flex h-target items-center gap-1.5 rounded-xl px-3.5 text-base font-extrabold outline-none focus-visible:ring-3 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-card aria-pressed:shadow-[0_0_0_3px_var(--foreground)]',
                    kindTone[option],
                  )}
                >
                  <KindGlyph kind={option} className="size-5" />
                  {t(kindLabelKey[option])}
                </Toggle>
              ))}
            </ToggleGroup>
          </FormRow>

          <div className="flex flex-col">
            <SheetList
              variant="row"
              label={t('entries.starts')}
              value={startTime}
              options={[
                ...startOptions(startTime).map((time) => ({
                  value: time,
                  label: formatTime(time, language),
                })),
                { value: customStart, label: t('entries.custom') },
              ]}
              onChange={(next) => {
                if (next === customStart) return setExactStart(true)
                setExactStart(false)
                setStartTime(next)
              }}
            />
            {exactStart && (
              <div className="px-4 pb-3">
                <TimeWheel value={startTime} onChange={setStartTime} />
              </div>
            )}
          </div>

          <FormRow stacked>
            <LengthPicker
              label={t('entries.howLong')}
              value={minutes}
              onChange={setMinutes}
            />
            <p aria-live="polite" className="text-sm text-muted-foreground">
              {t(end.daysLater > 0 ? 'entries.endsNextDay' : 'entries.ends', {
                time: formatTime(end.time, language),
              })}
            </p>
          </FormRow>
        </FormRows>

        <FormRows>
          <FormRow invalid={errors.cost !== undefined}>
            <Label
              htmlFor={`${ids}-cost`}
              className="shrink-0 text-base font-extrabold"
            >
              {t('entries.cost')}
            </Label>
            <input
              ref={costRef}
              id={`${ids}-cost`}
              inputMode="decimal"
              autoComplete="off"
              placeholder={t('entries.costHint', { currency: trip.currency })}
              value={cost}
              onChange={(event) => {
                setCost(event.target.value)
                setCostLanguage(language)
                if (parseCost(event.target.value, trip.currency, language).ok) {
                  setErrors((current) => ({ ...current, cost: undefined }))
                }
              }}
              aria-invalid={errors.cost !== undefined}
              aria-describedby={
                errors.cost === undefined ? undefined : `${ids}-cost-error`
              }
              className={rowFieldClass}
            />
            {errors.cost !== undefined && (
              <FieldError id={`${ids}-cost-error`} className="basis-full pb-1">
                {t('entries.costInvalid')}
              </FieldError>
            )}
          </FormRow>
          <FormRow stacked>
            <Label
              htmlFor={`${ids}-notes`}
              className="text-base font-extrabold"
            >
              {t('entries.notes')}
            </Label>
            <textarea
              id={`${ids}-notes`}
              rows={2}
              placeholder={t('entries.notesHint')}
              value={notes}
              onChange={(event) => setNotes(event.target.value)}
              className="w-full min-w-0 resize-y bg-transparent text-base outline-none placeholder:text-muted-foreground"
            />
          </FormRow>
        </FormRows>

        {failure !== null && (
          <SaveError
            ref={failureRef}
            message={failure}
            onRetry={() => onSubmit()}
          />
        )}

        <Button type="submit" aria-busy={pending}>
          {pending
            ? t('entries.saving')
            : t(initial === undefined ? 'entries.save' : 'entries.saveChanges')}
        </Button>
      </form>
      {initial !== undefined && (
        <FormRows className="mt-7">
          <button
            type="button"
            onClick={() => setDeleting(true)}
            className="flex min-h-14 w-full items-center px-4 text-left text-base font-extrabold text-foreground outline-none focus-visible:ring-3 focus-visible:ring-ring focus-visible:ring-inset [@media(hover:hover)]:hover:bg-muted/50"
          >
            {t('entries.deleteThis')}
          </button>
        </FormRows>
      )}
      {initial !== undefined && (
        <DeleteSheet
          entry={deleting ? initial : null}
          onClose={() => setDeleting(false)}
          // The form opens from the entry's detail, so the step back passes it.
          onDeleted={() => leave(dayPathOf(trip.id, initial.startsOn), 2)}
        />
      )}
    </>
  )
}

function Loading() {
  const { t } = useTranslation()
  return (
    <p role="status" className="pt-4 text-base text-muted-foreground">
      {t('shell.loading')}
    </p>
  )
}

// A length from five minutes to a whole day, as a grid drag can make.
const askedMinutes = z.coerce.number().int().min(5).max(1440)

/** The start and length an address asks for, each dropped when it fails to parse. */
function askOf(search: URLSearchParams): Partial<Prefill> {
  const start = clockTime.safeParse(search.get('start'))
  const minutes = askedMinutes.safeParse(search.get('minutes') ?? undefined)
  return {
    startTime: start.success ? start.data : undefined,
    minutes: minutes.success ? minutes.data : undefined,
  }
}

/**
 * `/entries/new?trip=<id>&date=<YYYY-MM-DD>`, opened from a day's Add, with an
 * optional `start=<HH:MM>` and `minutes=<5..1440>` from the calendar's grid.
 */
export function AddEntryPage() {
  const { t } = useTranslation()
  const [search] = useSearchParams()
  const tripId = search.get('trip') ?? undefined
  const date = localDate.safeParse(search.get('date'))
  const query = useTrip(tripId)

  if (query.isPending && tripId !== undefined) return <Loading />
  if (query.isError && query.data === undefined) {
    return (
      <>
        <PageHeader title={t('entries.addTitle')} backTo="/trips" />
        <LoadFailed
          message={t('day.loadFailed')}
          error={query.error}
          onRetry={() => void query.refetch()}
        />
      </>
    )
  }
  const trip = query.data?.trip
  if (
    trip === undefined ||
    !date.success ||
    date.data < trip.startsOn ||
    date.data > trip.endsOn
  ) {
    return (
      <>
        <PageHeader title={t('entries.addTitle')} backTo="/trips" />
        <p className="text-base text-muted-foreground">{t('day.notInTrip')}</p>
      </>
    )
  }
  return (
    <EntryForm
      trip={trip}
      date={date.data}
      dayEntries={(query.data?.entries ?? []).filter(
        (entry) => entry.startsOn === date.data,
      )}
      ask={askOf(search)}
    />
  )
}

/** `/entries/:entryId/edit`, opened from the entry's detail. */
export function EditEntryPage() {
  const { t } = useTranslation()
  const { entryId = '' } = useParams()
  const entry = useEntry(entryId)
  const trip = useTrip(entry.data?.tripId)

  // A deleted entry is gone even while its last read is still cached.
  const missing =
    entry.error instanceof ApiFailure && entry.error.code === 'not_found'
  if (
    missing ||
    (entry.isError && entry.data === undefined) ||
    (trip.isError && trip.data === undefined)
  ) {
    return (
      <>
        <PageHeader title={t('entries.editTitle')} backTo="/" />
        {missing ? (
          <p className="text-base text-muted-foreground">
            {t('entries.notFound')}
          </p>
        ) : (
          <LoadFailed
            message={t('entries.loadFailed')}
            error={entry.error ?? trip.error}
            onRetry={() => {
              void entry.refetch()
              void trip.refetch()
            }}
          />
        )}
      </>
    )
  }
  if (entry.data === undefined || trip.data === undefined) return <Loading />

  return (
    <EntryForm
      trip={trip.data.trip}
      date={entry.data.startsOn}
      initial={entry.data}
      dayEntries={[]}
      onReload={async () => (await entry.refetch()).data}
    />
  )
}

import type { Entry } from '@shared/entries.ts'
import { nowInZone } from '@shared/trip-time.ts'
import type { Trip } from '@shared/trips.ts'
import {
  type PointerEvent,
  type ReactNode,
  useEffect,
  useRef,
  useState,
} from 'react'
import { useTranslation } from 'react-i18next'
import { Link, useNavigate } from 'react-router'

import { kindTone } from '@/components/kinds'
import { buttonVariants } from '@/components/ui/button'
import { useMediaQuery } from '@/hooks/use-media-query'
import { formatMoney, formatTime } from '@/i18n/format'
import { useLanguage } from '@/i18n/use-language'
import { cn } from '@/lib/utils'
import { usePracticeMode } from '@/practice/practice-context'
import { ChevronIcon, PlusIcon } from '@/shell/icons'

import { tripsOn } from './calendar-range'
import {
  addHref,
  clockOf,
  freeHours,
  type HourBlock,
  layoutDay,
  openingMinute,
  slotMinutes,
  snapMinute,
} from './hour-layout'
import { HourScroller } from './hour-scroller'

const scale = { hourPx: 64, minPx: 48 }
// The hour an empty day opens on, the start an add on it takes too.
const emptyDayHour = 9
// How far a mouse travels before a press becomes a drag.
const dragThresholdPx = 6

const focusRing =
  'outline-none focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:ring-inset'

interface DayGridProps {
  date: string
  /** The trips shown, any of which may cover the date. */
  trips: Trip[]
  /** The shown entries starting on the date or the day before it. */
  entries: Entry[]
  now: Date
  /** Where the empty state leads when the legend hides a trip on the date. */
  showAllHref?: string
}

interface Drag {
  from: number
  to: number
}

function spanOf({ from, to }: Drag) {
  const start = Math.min(from, to)
  return { start, minutes: Math.max(from, to) + slotMinutes - start }
}

function NoTripDay({ showAllHref }: { showAllHref?: string }) {
  const { t } = useTranslation()
  // Practice holds one trip, so New trip would make a real one.
  const practice = usePracticeMode()
  return (
    <div className="flex flex-col items-center gap-3 rounded-xl border-[2.5px] border-dashed border-border p-6 text-center">
      <p className="text-base text-muted-foreground">
        {t('calendar.noTripDay')}
      </p>
      {(showAllHref !== undefined || !practice) && (
        <Link
          to={showAllHref ?? '/trips/new'}
          className="inline-flex min-h-target items-center rounded-lg text-base font-bold underline underline-offset-4 outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
        >
          {showAllHref === undefined
            ? t('trips.newTrip')
            : t('calendar.showAll')}
        </Link>
      )}
    </div>
  )
}

/**
 * One date as an hour grid holding every shown trip's entries, each at its own
 * trip's wall clock. A tap on a free hour opens the add form there, and from
 * 768px a mouse drag opens it with the span dragged. Neither saves anything.
 */
export function DayGrid({
  date,
  trips,
  entries,
  now,
  showAllHref,
}: DayGridProps) {
  const { t } = useTranslation()
  const language = useLanguage()
  const navigate = useNavigate()
  const canDrag = useMediaQuery('(min-width: 768px)')
  const laneRef = useRef<HTMLDivElement>(null)
  const pressRef = useRef<{ y: number; minute: number } | null>(null)
  const swallowClickRef = useRef(false)
  const [drag, setDrag] = useState<Drag | null>(null)

  // Escape drops a drag in progress, and the release after it adds nothing.
  useEffect(() => {
    if (drag === null) return
    function onKey(event: KeyboardEvent) {
      if (event.key !== 'Escape') return
      pressRef.current = null
      swallowClickRef.current = true
      setDrag(null)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [drag])

  const onDay = tripsOn(date, trips)
  if (onDay.length === 0) return <NoTripDay showAllHref={showAllHref} />

  // A date two trips share adds to the trip starting on it.
  const addTrip = onDay[onDay.length - 1].trip
  const tripOf = new Map(trips.map((trip) => [trip.id, trip]))
  const blocks = layoutDay(
    entries.filter((entry) => tripOf.has(entry.tripId)),
    date,
    scale,
  )
  const tripNow = nowInZone(now, addTrip.timeZone)
  const nowMinute = tripNow.date === date ? tripNow.minute : null
  const openMinute = nowMinute ?? openingMinute(blocks, emptyDayHour * 60)

  function offsetOf(clientY: number) {
    const top = laneRef.current?.getBoundingClientRect().top ?? 0
    return snapMinute(clientY - top, scale.hourPx)
  }

  function onPointerDown(event: PointerEvent<HTMLDivElement>) {
    swallowClickRef.current = false
    const onBlock =
      event.target instanceof Element && event.target.closest('[data-block]')
    if (!canDrag || event.pointerType !== 'mouse' || event.button !== 0) return
    if (onBlock) return
    pressRef.current = { y: event.clientY, minute: offsetOf(event.clientY) }
  }

  function onPointerMove(event: PointerEvent<HTMLDivElement>) {
    const press = pressRef.current
    if (press === null) return
    if (drag === null) {
      if (Math.abs(event.clientY - press.y) < dragThresholdPx) return
      event.currentTarget.setPointerCapture(event.pointerId)
    }
    setDrag({ from: press.minute, to: offsetOf(event.clientY) })
  }

  function onPointerUp() {
    pressRef.current = null
    if (drag === null) return
    swallowClickRef.current = true
    setDrag(null)
    const { start, minutes } = spanOf(drag)
    void navigate(addHref(addTrip, date, start, minutes))
  }

  function onPointerCancel() {
    pressRef.current = null
    setDrag(null)
  }

  function block({
    entry,
    startMinute,
    endMinute,
    top,
    height,
    column,
    columns,
  }: HourBlock) {
    const trip = tripOf.get(entry.tripId)
    const cost =
      entry.costMinor === null || trip === undefined
        ? null
        : formatMoney(entry.costMinor, trip.currency, language)
    return (
      <Link
        key={entry.id}
        to={`/entries/${encodeURIComponent(entry.id)}`}
        draggable={false}
        data-block=""
        className={cn(
          // Over the free hours a short block's floor reaches, under the phone tabs.
          'absolute z-10 flex flex-col overflow-hidden rounded-lg px-2.5 py-1 text-start',
          kindTone[entry.kind ?? 'none'],
          focusRing,
        )}
        style={{
          top: top + 1,
          height: height - 2,
          left: `calc(${(column / columns) * 100}% + 2px)`,
          width: `calc(${100 / columns}% - 4px)`,
        }}
      >
        <span className="truncate text-sm font-extrabold">{entry.title}</span>
        <span className="truncate text-sm">
          {formatTime(clockOf(startMinute), language)}–
          {formatTime(clockOf(endMinute % (24 * 60)), language)}
          {cost !== null && ` · ${cost}`}
        </span>
      </Link>
    )
  }

  function freeHour(hour: number) {
    const time = formatTime(clockOf(hour * 60), language)
    return (
      <Link
        key={`free-${hour}`}
        to={addHref(addTrip, date, hour * 60, 60)}
        draggable={false}
        aria-label={t('calendar.addAt', { time })}
        className={cn(
          'group absolute inset-x-0 flex items-center gap-1.5 rounded-lg px-3 text-sm font-bold text-muted-foreground hover:bg-muted',
          focusRing,
        )}
        style={{ top: hour * scale.hourPx, height: scale.hourPx }}
      >
        <PlusIcon className="size-4 opacity-0 group-hover:opacity-100 group-focus-visible:opacity-100" />
        <span
          aria-hidden="true"
          className="opacity-0 group-hover:opacity-100 group-focus-visible:opacity-100"
        >
          {time}
        </span>
      </Link>
    )
  }

  // Free hours and blocks interleave by time, so the tab order reads the day.
  const items: { minute: number; node: ReactNode }[] = [
    ...freeHours(blocks).map((hour) => ({
      minute: hour * 60,
      node: freeHour(hour),
    })),
    ...blocks.map((placed) => ({
      minute: placed.startMinute,
      node: block(placed),
    })),
  ].sort((a, b) => a.minute - b.minute)

  const dragged = drag === null ? null : spanOf(drag)

  return (
    <div className="flex flex-col gap-3">
      <ul className="flex flex-col gap-1">
        {onDay.map(({ trip }) => (
          <li
            key={trip.id}
            className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1"
          >
            <Link
              to={`/trips/${encodeURIComponent(trip.id)}/days/${date}`}
              aria-label={t('calendar.openDay', { trip: trip.name })}
              className="inline-flex min-h-target min-w-0 items-center gap-1 rounded-lg text-base font-bold underline underline-offset-4 outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
            >
              <span className="truncate">{trip.name}</span>
              <ChevronIcon className="size-5 shrink-0" />
            </Link>
            <Link
              to={`/entries/new?${new URLSearchParams({ trip: trip.id, date })}`}
              aria-label={t('calendar.addTo', { trip: trip.name })}
              className={cn(buttonVariants())}
            >
              <PlusIcon />
              {t('day.add')}
            </Link>
          </li>
        ))}
      </ul>

      <HourScroller hourPx={scale.hourPx} openMinute={openMinute}>
        {/* The drag is a mouse shortcut, and the free-hour links are its path for touch and keyboard. */}
        <div
          ref={laneRef}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
          onPointerCancel={onPointerCancel}
          onClickCapture={(event) => {
            if (!swallowClickRef.current) return
            swallowClickRef.current = false
            event.preventDefault()
            event.stopPropagation()
          }}
          className="relative isolate h-full select-none"
        >
          {items.map(({ node }) => node)}

          {dragged !== null && (
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-0.5 z-20 flex items-start rounded-lg border-2 border-dashed border-foreground bg-card/70 px-2.5 py-1 text-sm font-extrabold"
              style={{
                top: (dragged.start / 60) * scale.hourPx,
                height: (dragged.minutes / 60) * scale.hourPx,
              }}
            >
              {t('calendar.newSpan', {
                from: formatTime(clockOf(dragged.start), language),
                to: formatTime(
                  clockOf((dragged.start + dragged.minutes) % (24 * 60)),
                  language,
                ),
              })}
            </div>
          )}

          {nowMinute !== null && (
            <div
              role="img"
              aria-label={t('calendar.nowAt', {
                time: formatTime(clockOf(nowMinute), language),
              })}
              className="pointer-events-none absolute inset-x-0 z-20 flex items-center"
              style={{ top: (nowMinute / 60) * scale.hourPx - 5 }}
            >
              <span className="-ms-1.5 size-2.5 rounded-full bg-foreground" />
              <span className="h-0.5 flex-1 bg-foreground" />
            </div>
          )}
        </div>
      </HourScroller>
    </div>
  )
}

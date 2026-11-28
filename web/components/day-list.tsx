import type { Entry } from '@shared/entries.ts'
import { CheckIcon, ChevronDownIcon } from 'lucide-react'
import { useId, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router'

import type { DayRow } from '@/components/day-state'
import { DeleteSheet } from '@/components/delete-sheet'
import { EntryCheck } from '@/components/entry-check'
import { KindGlyph } from '@/components/kind-icons'
import { kindTone } from '@/components/kinds'
import { SwipeRow } from '@/components/swipe-row'
import { buttonVariants } from '@/components/ui/button'
import { formatDuration, formatMoney, formatTime } from '@/i18n/format'
import type { Language } from '@/i18n/resources'
import { useLanguage } from '@/i18n/use-language'
import { cn } from '@/lib/utils'
import { PlusIcon } from '@/shell/icons'

interface DayListProps {
  rows: DayRow[]
  /** The trip currency every cost is in. */
  currency: string
  /** Where the empty state's Add leads. */
  addTo: string
  /**
   * Whether the day is the trip's current date, which leads with the entry
   * under way, lists Next, and folds what is done. Other days keep one list.
   */
  nowFirst?: boolean
}

// The link stretches over its row, so a tap anywhere opens the entry while the
// check stays its own control. Links set draggable false, since a link drag
// cancels the swipe before it claims.
const stretchedLink =
  'outline-none after:absolute after:inset-0 after:rounded-xl focus-visible:after:ring-3 focus-visible:after:ring-ring/50'

function minutesOf(entry: Entry) {
  const start = Date.parse(`${entry.startsOn}T${entry.startTime}:00Z`)
  const end = Date.parse(`${entry.endsOn}T${entry.endTime}:00Z`)
  return Math.round((end - start) / 60_000)
}

interface RowProps {
  row: DayRow
  cost: string | null
  language: Language
}

function NowCard({
  row: { entry, minutesLeft, progress },
  cost,
  language,
}: RowProps) {
  const { t } = useTranslation()
  return (
    <div
      className={cn(
        'relative grid grid-cols-[1fr_auto] items-start gap-x-2 gap-y-1.5 rounded-2xl p-5',
        entry.kind === null ? 'bg-now text-foreground' : kindTone[entry.kind],
      )}
    >
      <Link
        to={`/entries/${encodeURIComponent(entry.id)}`}
        draggable={false}
        className={cn(
          'flex min-w-0 flex-col gap-1.5 after:rounded-2xl',
          stretchedLink,
        )}
      >
        <span className="text-sm font-extrabold">
          {t('day.happeningNow')} ·{' '}
          {t('day.timeLeft', {
            duration: formatDuration(minutesLeft ?? 0, language),
          })}
        </span>
        <span className="font-heading text-xl font-extrabold break-words text-foreground">
          {entry.title}
        </span>
        <span className="text-base text-foreground/80">
          {formatTime(entry.startTime, language)}–
          {formatTime(entry.endTime, language)}
          {cost !== null && ` · ${cost}`}
        </span>
      </Link>
      <EntryCheck entry={entry} checked={false} />
      <span
        aria-hidden="true"
        className="col-span-full mt-1 h-2.5 overflow-hidden rounded-full bg-card"
      >
        <span
          className="block h-full rounded-full bg-current"
          style={{ width: `${Math.round((progress ?? 0) * 100)}%` }}
        />
      </span>
    </div>
  )
}

function DoneRow({ row: { entry }, language }: RowProps) {
  const { t } = useTranslation()
  return (
    <div className="relative grid min-h-target grid-cols-[auto_1fr] @min-[21rem]:grid-cols-[--spacing(10)_auto_1fr] items-center gap-x-2 rounded-xl px-2 py-1 text-muted-foreground">
      <span
        aria-hidden="true"
        className={cn(
          'hidden size-10 items-center @min-[21rem]:flex justify-center rounded-lg opacity-60',
          kindTone[entry.kind ?? 'none'],
        )}
      >
        <KindGlyph kind={entry.kind} className="size-5" />
      </span>
      <EntryCheck entry={entry} checked />
      <Link
        to={`/entries/${encodeURIComponent(entry.id)}`}
        draggable={false}
        className={cn(
          'grid min-w-0 items-center gap-x-3 @min-[21rem]:grid-cols-[1fr_auto]',
          stretchedLink,
        )}
      >
        <span className="min-w-0 text-base font-semibold break-words">
          <span className="sr-only">{t('day.done')}, </span>
          {entry.title}
        </span>
        <span className="text-base font-extrabold">
          {formatTime(entry.startTime, language)}
        </span>
      </Link>
    </div>
  )
}

/** An upcoming row, or a missed one, which still needs doing and says so. */
function OpenRow({ row: { entry, state }, cost, language }: RowProps) {
  const { t } = useTranslation()
  return (
    <div className="relative grid min-h-target grid-cols-[auto_1fr] @min-[21rem]:grid-cols-[--spacing(12)_auto_1fr] items-center gap-x-2 rounded-xl px-2 py-1.5">
      <span
        aria-hidden="true"
        className={cn(
          'hidden size-12 items-center @min-[21rem]:flex justify-center rounded-lg',
          kindTone[entry.kind ?? 'none'],
        )}
      >
        <KindGlyph kind={entry.kind} className="size-6" />
      </span>
      <EntryCheck entry={entry} checked={false} />
      <Link
        to={`/entries/${encodeURIComponent(entry.id)}`}
        draggable={false}
        className={cn(
          'grid min-w-0 items-center gap-x-3 @min-[21rem]:grid-cols-[1fr_auto]',
          stretchedLink,
        )}
      >
        <span className="flex min-w-0 flex-col">
          <span className="text-lg font-extrabold break-words">
            {entry.title}
            {state === 'missed' && (
              <span className="ms-2 text-sm font-extrabold whitespace-nowrap">
                {t('day.notDone')}
              </span>
            )}
          </span>
          <span className="text-sm text-muted-foreground">
            {formatDuration(minutesOf(entry), language)}
            {cost !== null && ` · ${cost}`}
          </span>
        </span>
        <span className="text-lg font-extrabold">
          {formatTime(entry.startTime, language)}
        </span>
      </Link>
    </div>
  )
}

function DayRowView(props: RowProps) {
  if (props.row.state === 'now') return <NowCard {...props} />
  if (props.row.state === 'done') return <DoneRow {...props} />
  return <OpenRow {...props} />
}

/**
 * The day's entries, each revealing Delete on a left swipe beside the entry
 * screen's own. The current date leads with the entry under way, then Next
 * with a missed entry first, then a fold of the done entries.
 */
export function DayList({
  rows,
  currency,
  addTo,
  nowFirst = false,
}: DayListProps) {
  const { t } = useTranslation()
  const language = useLanguage()
  const [deleting, setDeleting] = useState<Entry | null>(null)
  const [foldOpen, setFoldOpen] = useState(false)
  const nextId = useId()
  const doneId = useId()

  if (rows.length === 0) {
    return (
      <div className="flex flex-col items-center gap-4 rounded-xl border-[2.5px] border-dashed border-border p-6 text-center">
        <p className="text-base text-muted-foreground">{t('day.empty')}</p>
        <Link to={addTo} className={cn(buttonVariants())}>
          <PlusIcon />
          {t('day.add')}
        </Link>
      </div>
    )
  }

  function items(list: DayRow[]) {
    return list.map((row) => (
      <li key={row.entry.id} className="@container">
        <SwipeRow onDelete={() => setDeleting(row.entry)}>
          <DayRowView
            row={row}
            cost={
              row.entry.costMinor === null
                ? null
                : formatMoney(row.entry.costMinor, currency, language)
            }
            language={language}
          />
        </SwipeRow>
      </li>
    ))
  }

  const sheet = (
    <DeleteSheet entry={deleting} onClose={() => setDeleting(null)} />
  )

  if (!nowFirst) {
    return (
      <>
        <ol className="flex flex-col gap-2">{items(rows)}</ol>
        {sheet}
      </>
    )
  }

  const now = rows.filter(({ state }) => state === 'now')
  const next = [
    ...rows.filter(({ state }) => state === 'missed'),
    ...rows.filter(({ state }) => state === 'upcoming'),
  ]
  const done = rows.filter(({ state }) => state === 'done')
  const doneTitles = new Intl.ListFormat(language, {
    style: 'short',
    type: 'unit',
  }).format(done.map(({ entry }) => entry.title))

  return (
    <>
      <div className="flex flex-col gap-4">
        {now.length > 0 && (
          <ol className="flex flex-col gap-2">{items(now)}</ol>
        )}

        {next.length > 0 && (
          <section aria-labelledby={nextId} className="flex flex-col gap-1">
            <h2
              id={nextId}
              className="px-2 text-sm font-extrabold tracking-wide text-muted-foreground uppercase"
            >
              {t('day.next')}
            </h2>
            <ol className="flex flex-col gap-1">{items(next)}</ol>
          </section>
        )}

        {done.length > 0 && (
          <div className="flex flex-col gap-1">
            <button
              type="button"
              aria-expanded={foldOpen}
              aria-controls={doneId}
              onClick={() => setFoldOpen((open) => !open)}
              className="flex min-h-target w-full items-center gap-2 rounded-xl border-[2.5px] border-dashed border-border px-4 text-start text-base font-bold text-muted-foreground outline-none hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50"
            >
              <CheckIcon
                aria-hidden="true"
                className="size-5 shrink-0"
                strokeWidth={2.6}
              />
              {/* Relative, so the clip holds the hidden suffix, which would
                  otherwise sit past the line's end and scroll the page. */}
              <span className="relative min-w-0 flex-1 truncate">
                {t('day.doneFold', { titles: doneTitles })}
                <span className="sr-only">
                  , {foldOpen ? t('day.hideDone') : t('day.showDone')}
                </span>
              </span>
              <ChevronDownIcon
                aria-hidden="true"
                className={cn('size-5 shrink-0', foldOpen && 'rotate-180')}
              />
            </button>
            <ol id={doneId} hidden={!foldOpen} className="flex flex-col gap-1">
              {items(done)}
            </ol>
          </div>
        )}
      </div>
      {sheet}
    </>
  )
}

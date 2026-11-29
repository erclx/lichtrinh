import { MinusIcon, PlusIcon } from 'lucide-react'
import { type ReactNode, useId, useState } from 'react'
import { useTranslation } from 'react-i18next'

import { Button } from '@/components/ui/button'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import { lengths, stepLength } from '@/features/entries/lengths'
import { formatDuration, formatUnit } from '@/i18n/format'
import { useLanguage } from '@/i18n/use-language'

const customValue = 'custom'

// Equal shares of one row, each never narrower than its label, so the five sit
// on one line at the default size and wrap once a larger Text Size stops a fit.
const chipClass =
  'min-w-max flex-1 border-2 border-input bg-card px-2 text-foreground whitespace-nowrap aria-pressed:border-primary aria-pressed:bg-primary aria-pressed:text-primary-foreground'

function isQuick(minutes: number) {
  return (lengths as readonly number[]).includes(minutes)
}

interface Step {
  label: string
  /** The length the press makes, or undefined at a bound. */
  next: number | undefined
}

interface StepButtonProps {
  step: Step
  icon: ReactNode
  onChange: (minutes: number) => void
}

// It stays focusable at a bound, so a press there keeps focus in place.
function StepButton({ step, icon, onChange }: StepButtonProps) {
  return (
    <Button
      type="button"
      variant="ghost"
      aria-label={step.label}
      disabled={step.next === undefined}
      focusableWhenDisabled
      onClick={() => {
        if (step.next !== undefined) onChange(step.next)
      }}
      className="size-target px-0 aria-disabled:opacity-50"
    >
      {icon}
    </Button>
  )
}

interface StepperProps {
  label: string
  shown: string
  less: Step
  more: Step
  onChange: (minutes: number) => void
}

function Stepper({ label, shown, less, more, onChange }: StepperProps) {
  return (
    <div
      role="group"
      aria-label={label}
      className="flex items-center gap-1 rounded-lg border-2 border-input bg-card p-0.5"
    >
      <StepButton
        step={less}
        icon={<MinusIcon aria-hidden="true" />}
        onChange={onChange}
      />
      <span className="min-w-0 flex-1 text-center text-base font-extrabold tabular-nums">
        {shown}
      </span>
      <StepButton
        step={more}
        icon={<PlusIcon aria-hidden="true" />}
        onChange={onChange}
      />
    </div>
  )
}

interface LengthPickerProps {
  label: string
  /** The length in minutes. */
  value: number
  onChange: (minutes: number) => void
}

/**
 * How long, as four quick chips and an Other chip opening an hour stepper and a
 * minute stepper. A length none of the chips offer opens on Other as stored,
 * so an edit keeps it until a person moves it.
 */
export function LengthPicker({ label, value, onChange }: LengthPickerProps) {
  const { t } = useTranslation()
  const language = useLanguage()
  const labelId = useId()
  const [customChosen, setCustomChosen] = useState(false)
  const custom = customChosen || !isQuick(value)
  const hours = Math.floor(value / 60)
  const minutes = value % 60

  // A press keeps the steppers open, even on a length a chip offers.
  function step(next: number) {
    setCustomChosen(true)
    onChange(next)
  }

  return (
    <div className="flex flex-col gap-2">
      <span id={labelId} className="text-sm font-extrabold">
        {label}
      </span>
      <ToggleGroup
        aria-labelledby={labelId}
        value={[custom ? customValue : String(value)]}
        onValueChange={([next]) => {
          // A tap on the pressed chip clears the group, which keeps the length.
          if (next === undefined) return
          if (next === customValue) {
            setCustomChosen(true)
            return
          }
          setCustomChosen(false)
          onChange(Number(next))
        }}
        className="flex w-full flex-wrap gap-1.5 rounded-none bg-transparent p-0"
      >
        {lengths.map((length) => (
          <ToggleGroupItem
            key={length}
            value={String(length)}
            className={chipClass}
          >
            {formatDuration(length, language)}
          </ToggleGroupItem>
        ))}
        <ToggleGroupItem value={customValue} className={chipClass}>
          {t('entries.otherLength')}
        </ToggleGroupItem>
      </ToggleGroup>
      {custom && (
        <div className="flex flex-col gap-1.5">
          <Stepper
            label={t('entries.lengthHours')}
            shown={formatUnit(hours, 'hour', language)}
            less={{
              label: t('entries.removeHour'),
              next: stepLength(value, 'hours', -1),
            }}
            more={{
              label: t('entries.addHour'),
              next: stepLength(value, 'hours', 1),
            }}
            onChange={step}
          />
          <Stepper
            label={t('entries.lengthMinutes')}
            shown={formatUnit(minutes, 'minute', language)}
            less={{
              label: t('entries.removeMinutes'),
              next: stepLength(value, 'minutes', -1),
            }}
            more={{
              label: t('entries.addMinutes'),
              next: stepLength(value, 'minutes', 1),
            }}
            onChange={step}
          />
        </div>
      )}
    </div>
  )
}

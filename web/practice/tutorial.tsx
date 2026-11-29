import { TUTORIAL_STEPS, tutorialStep } from '@shared/practice.ts'
import { useQuery } from '@tanstack/react-query'
import { XIcon } from 'lucide-react'
import { useId } from 'react'
import { useTranslation } from 'react-i18next'

import { Button } from '@/components/ui/button'
import { chatKeys, readStatus } from '@/features/chat/chat-api'
import { cn } from '@/lib/utils'
import { useSession } from '@/session/session-context'

import { TUTORIAL_ACTS, usePractice } from './practice-context'
import { useEnterPractice, useExitPractice } from './use-practice-nav'

const quiet =
  'inline-flex min-h-target items-center justify-center rounded-xl border-[1.5px] border-background/50 px-4 text-base font-extrabold text-background outline-none hover:bg-background/10 focus-visible:ring-3 focus-visible:ring-background/60'
const loud =
  'inline-flex min-h-target items-center justify-center rounded-xl bg-background px-4 text-base font-extrabold text-foreground outline-none hover:bg-background/90 focus-visible:ring-3 focus-visible:ring-background/60 focus-visible:ring-offset-2 focus-visible:ring-offset-foreground'

/** Whether the assistant can take the talk step now, read from the status poll. */
function useCanTalk() {
  const { user } = useSession()
  const status = useQuery({
    queryKey: chatKeys.status(),
    queryFn: readStatus,
    enabled: user?.canChat === true,
  })
  return user?.canChat === true && status.data?.online === true
}

/**
 * The four coach steps over the practice trip, each moving on when its act
 * happens, set at the foot clear of the control it points at, with a way
 * past every step. The talk step offers Next while the assistant is off.
 */
export function Coach() {
  const { t } = useTranslation()
  const titleId = useId()
  const { on, coaching, step, setStep, stopCoaching } = usePractice()
  const canTalk = useCanTalk()
  const exit = useExitPractice()
  if (!on || !coaching || step === null) return null

  if (step >= TUTORIAL_STEPS) {
    return (
      <section
        aria-labelledby={titleId}
        aria-live="polite"
        className="flex flex-col gap-3 rounded-2xl bg-foreground p-5 text-background shadow-lg"
      >
        <h2 id={titleId} className="font-heading text-lg font-extrabold">
          {t('practice.doneTitle')}
        </h2>
        <p className="text-base">{t('practice.doneBody')}</p>
        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={exit} className={loud}>
            {t('practice.exitPractice')}
          </button>
          <button type="button" onClick={stopCoaching} className={quiet}>
            {t('practice.stay')}
          </button>
        </div>
      </section>
    )
  }

  const act = TUTORIAL_ACTS[step]
  const words = act === 'talk' && !canTalk ? 'talkOff' : act
  // A step with nothing to press moves on by hand.
  const byHand = words === 'talkOff' || act === 'check'
  const next = () => setStep(tutorialStep.parse(step + 1))
  const skip = () => {
    setStep(TUTORIAL_STEPS)
    stopCoaching()
  }

  return (
    <section
      aria-labelledby={titleId}
      aria-live="polite"
      className="flex flex-col gap-3 rounded-2xl bg-foreground p-5 text-background shadow-lg"
    >
      <h2 id={titleId} className="font-heading text-lg font-extrabold">
        {t('practice.stepTitle', {
          step: step + 1,
          total: TUTORIAL_STEPS,
          title: t(`practice.steps.${words}.title`),
        })}
      </h2>
      <p className="text-base">{t(`practice.steps.${words}.body`)}</p>
      <div
        role="img"
        aria-label={t('practice.progress', {
          step: step + 1,
          total: TUTORIAL_STEPS,
        })}
        className="flex gap-1.5"
      >
        {TUTORIAL_ACTS.map((each, index) => (
          <span
            key={each}
            className={cn(
              'h-1 w-7 rounded-full',
              index <= step ? 'bg-background' : 'bg-background/30',
            )}
          />
        ))}
      </div>
      <div className="flex flex-wrap gap-2">
        {byHand && (
          <button type="button" onClick={next} className={loud}>
            {act === 'check' ? t('practice.finish') : t('practice.next')}
          </button>
        )}
        <button type="button" onClick={skip} className={quiet}>
          {byHand ? t('practice.skip') : t('practice.skipTutorial')}
        </button>
      </div>
    </section>
  )
}

/**
 * Today's offer of the tutorial to an account that has never opened it,
 * hidden for good once dismissed, since the dismissal writes it finished.
 */
export function TutorialCard() {
  const { t } = useTranslation()
  const titleId = useId()
  const { on, step, stepRead, setStep } = usePractice()
  const enter = useEnterPractice()
  if (on || !stepRead || step !== null) return null
  return (
    <section
      aria-labelledby={titleId}
      className="mb-4 flex items-center gap-3 rounded-2xl border-[1.5px] border-border bg-card p-4 text-card-foreground"
    >
      <div className="min-w-0 flex-1">
        <h2 id={titleId} className="text-base font-extrabold">
          {t('practice.cardTitle')}
        </h2>
        <p className="text-sm text-muted-foreground">
          {t('practice.cardBody')}
        </p>
      </div>
      <Button onClick={() => enter({ tutorial: true })} className="shrink-0">
        {t('practice.cardStart')}
      </Button>
      <Button
        variant="ghost"
        size="icon"
        aria-label={t('practice.cardDismiss')}
        onClick={() => setStep(TUTORIAL_STEPS)}
        className="size-target shrink-0 rounded-full"
      >
        <XIcon aria-hidden="true" className="size-6" strokeWidth={2.6} />
      </Button>
    </section>
  )
}

/** Today's empty state's way into the practice trip, with the tutorial. */
export function TryPracticeButton() {
  const { t } = useTranslation()
  const enter = useEnterPractice()
  return (
    <Button
      variant="ghost"
      onClick={() => enter({ tutorial: true })}
      className="w-full bg-muted"
    >
      {t('practice.tryPractice')}
    </Button>
  )
}

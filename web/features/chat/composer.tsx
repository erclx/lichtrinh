import type { VoiceSend } from '@shared/voice.ts'
import { ArrowRightIcon, SquareIcon } from 'lucide-react'
import {
  type FormEvent,
  type KeyboardEvent,
  useEffect,
  useRef,
  useState,
} from 'react'
import { useTranslation } from 'react-i18next'

import { editRatio } from '@/features/chat/voice/edit-ratio'
import { takeListenRequest } from '@/features/chat/voice/listen-request'
import { ListeningBar } from '@/features/chat/voice/listening-bar'
import { MicButton } from '@/features/chat/voice/mic-button'
import { isRecording, type TalkState } from '@/features/chat/voice/talk'
import { useTalk } from '@/features/chat/voice/use-talk'
import {
  MicDeniedCard,
  TalkLine,
  VoiceOffCard,
} from '@/features/chat/voice/voice-notice'
import { cn } from '@/lib/utils'
import { safeWhenEmpty, useHold } from '@/update/holds'

interface ComposerProps {
  /** A turn is running, so Stop replaces Send and Enter sends nothing. */
  running: boolean
  /** The workspace PC is off, which the offline card above explains. */
  offline: boolean
  /** The app reaches the API. Without it the row waits, whatever else is off. */
  connected: boolean
  /**
   * Whether voice answers, from the status read. False draws the mic off,
   * and null, from an API reporting no voice, leaves it on.
   */
  voiceOnline: boolean | null
  /** The model is still loading, so the box says typing still works. */
  loading?: boolean
  /** The thread holds nothing yet, so the hint and the samples show. */
  empty: boolean
  /** Whom the voice-off card asks, or null for the admin. */
  contactName: string | null
  /** The reader is an admin, whose voice-off card has nobody to tell. */
  admin: boolean
  /** Resolves false when the send was turned away, putting the text back. */
  onSend: (text: string, voice?: VoiceSend) => Promise<boolean>
  onStop: () => void
}

const round =
  'inline-flex size-target shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground outline-none focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:ring-offset-2 focus-visible:ring-offset-background disabled:opacity-50'

const SAMPLES = [
  'talk.sampleCoffee',
  'talk.sampleDinner',
  'talk.sampleTaxi',
  'talk.sampleCost',
] as const

/**
 * The message box under a thread, with the mic and Send at its foot. Enter
 * sends and Shift+Enter breaks a line. While the traveler speaks the box
 * keeps its place and writes the words so far, growing to about four lines,
 * so the thread stays in view. The transcript lands after any typed text, to
 * fix before Send, and the voice notices sit just above the box.
 */
export function Composer({
  running,
  offline,
  connected,
  voiceOnline,
  loading = false,
  empty,
  contactName,
  admin,
  onSend,
  onStop,
}: ComposerProps) {
  const { t } = useTranslation()
  const [text, setText] = useState('')
  // The box right after the words landed, which the edit ratio reads.
  const [landed, setLanded] = useState<string | null>(null)
  // The typed text a clip lands after, kept as a ref for the late landing
  // and as state for the box to draw while the traveler speaks.
  const typedBefore = useRef('')
  const [spokenAfter, setSpokenAfter] = useState('')
  const box = useRef<HTMLTextAreaElement>(null)
  const talk = useTalk((words) => {
    const next =
      typedBefore.current === '' ? words : `${typedBefore.current} ${words}`
    setText(next)
    setLanded(next)
  })
  const recording = isRecording(talk.state)
  const blocked = offline || !connected
  // A clip lives in no field, so a reload would drop it unseen.
  useHold(recording)

  useEffect(() => {
    if (talk.state.phase === 'review') box.current?.focus()
  }, [talk.state])

  // The docked field's mic opened this chat to listen. A timer takes the
  // request, so the extra mount a development build runs never spends it.
  const listenOff = blocked || voiceOnline === false
  useEffect(() => {
    const timer = setTimeout(() => {
      if (takeListenRequest() && !listenOff) void talk.tap()
    }, 0)
    return () => clearTimeout(timer)
    // Runs on mount alone, since a request belongs to the box that opens.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  function tapMic() {
    // A second clip in review replaces the first, after the same typed text.
    if (talk.state.phase !== 'review') typedBefore.current = text.trim()
    setSpokenAfter(typedBefore.current)
    void talk.tap()
  }

  async function submit() {
    const asked = text.trim()
    if (running || blocked || recording || asked === '') return
    const voice =
      talk.state.phase === 'review' && landed !== null
        ? {
            transcriptionId: talk.state.transcriptionId,
            editRatio: editRatio(landed, asked),
          }
        : undefined
    setText('')
    const accepted = await onSend(asked, voice)
    if (!accepted) {
      setText((typed) => (typed === '' ? asked : typed))
      return
    }
    setLanded(null)
    talk.sent()
  }

  function onKeyDown(event: KeyboardEvent<HTMLTextAreaElement>) {
    if (event.key !== 'Enter' || event.shiftKey) return
    // An input method composing Vietnamese uses Enter to commit a word.
    if (event.nativeEvent.isComposing) return
    event.preventDefault()
    void submit()
  }

  function onSubmit(event: FormEvent) {
    event.preventDefault()
    void submit()
  }

  function pickSample(sample: string) {
    setText(sample)
    box.current?.focus()
  }

  const placeholder = !connected
    ? t('offline.needsConnection')
    : offline
      ? t('chat.offlinePlaceholder')
      : running
        ? t('chat.workingPlaceholder')
        : loading
          ? t('chat.loadingPlaceholder')
          : t('chat.messagePlaceholder')

  // A failed clip shows voice off until a status read says otherwise.
  const voiceOff =
    !blocked &&
    (voiceOnline === false ||
      (voiceOnline === null && talk.state.phase === 'off'))
  const guide = empty && !blocked && !voiceOff
  const showSamples =
    guide && text === '' && talk.state.phase !== 'review' && talk.words === ''

  return (
    <div className="flex flex-col gap-3">
      {voiceOff && <VoiceOffCard contactName={contactName} admin={admin} />}
      {talk.state.phase === 'denied' && <MicDeniedCard />}
      <Notice state={talk.state} hint={guide} />
      {showSamples && (
        <ul aria-label={t('talk.samplesLabel')} className="flex flex-col gap-2">
          {SAMPLES.map((key) => (
            <li key={key}>
              <button
                type="button"
                onClick={() => pickSample(t(key))}
                className="min-h-12 w-full rounded-lg border-2 border-border bg-card px-4 py-2.5 text-left text-base font-bold text-card-foreground outline-none focus-visible:ring-3 focus-visible:ring-ring/50 active:bg-muted [@media(hover:hover)]:hover:bg-muted"
              >
                “{t(key)}”
              </button>
            </li>
          ))}
        </ul>
      )}
      <form
        onSubmit={onSubmit}
        className={cn(
          'flex flex-col gap-1.5 rounded-xl border-2 bg-card px-3 pt-2 pb-2 text-card-foreground',
          recording
            ? 'border-ring'
            : 'border-input focus-within:border-ring focus-within:ring-3 focus-within:ring-ring/50',
          blocked && 'opacity-60',
        )}
        {...safeWhenEmpty}
      >
        {recording ? (
          <>
            <SpokenWords before={spokenAfter} words={talk.words} />
            <ListeningBar
              state={talk.state}
              stream={talk.stream}
              onStop={talk.stop}
            />
          </>
        ) : (
          <>
            <textarea
              ref={box}
              value={text}
              onChange={(event) => setText(event.target.value)}
              onKeyDown={onKeyDown}
              disabled={blocked}
              rows={1}
              aria-label={t('chat.messageLabel')}
              placeholder={placeholder}
              className={cn(
                'field-sizing-content max-h-[calc(4lh+--spacing(2))] min-h-10 w-full resize-none bg-transparent px-1 py-1 text-base/7 outline-none placeholder:text-muted-foreground',
                // Keeps the longest reason on one line.
                !connected && 'placeholder:text-sm',
              )}
            />
            <div className="flex items-center justify-end gap-2.5">
              <MicButton
                off={listenOff}
                reason={t(
                  connected ? 'talk.micOff' : 'offline.needsConnection',
                )}
                onTap={tapMic}
              />
              {running ? (
                <button
                  type="button"
                  onClick={onStop}
                  aria-label={t('chat.stop')}
                  className={round}
                >
                  <SquareIcon
                    aria-hidden="true"
                    className="size-5"
                    fill="currentColor"
                  />
                </button>
              ) : (
                <button
                  type="submit"
                  disabled={blocked}
                  aria-label={t('chat.send')}
                  className={round}
                >
                  <ArrowRightIcon
                    aria-hidden="true"
                    className="size-7"
                    strokeWidth={2.6}
                  />
                </button>
              )}
            </div>
          </>
        )}
      </form>
      <p role="status" className="sr-only">
        {announcement(talk.state, t)}
      </p>
    </div>
  )
}

// The words the model may still change as it hears more.
const INTERIM = 3

/**
 * The words so far inside the box, settled ones dark and the newest muted,
 * with the newest line kept in view as they grow. A screen reader skips them,
 * hearing the mic's state and then the landed text.
 */
function SpokenWords({ before, words }: { before: string; words: string }) {
  const spoken = words.trim() === '' ? [] : words.trim().split(/\s+/)
  const settled = [before, ...spoken.slice(0, -INTERIM)]
    .filter(Boolean)
    .join(' ')
  const interim = spoken.slice(-INTERIM).join(' ')

  return (
    <div
      aria-hidden="true"
      data-testid="spoken-words"
      className="flex max-h-[calc(4lh+--spacing(2))] min-h-10 flex-col-reverse overflow-y-auto px-1 py-1 text-base/7 wrap-anywhere"
    >
      <p>
        {settled !== '' && <span data-settled="">{settled}</span>}
        {settled !== '' && interim !== '' && ' '}
        {interim !== '' && (
          <span data-interim="" className="text-muted-foreground">
            {interim}
          </span>
        )}
      </p>
    </div>
  )
}

function Notice({ state, hint }: { state: TalkState; hint: boolean }) {
  const { t } = useTranslation()

  if (state.phase === 'review') {
    return (
      <>
        <TalkLine>{t('talk.review')}</TalkLine>
        {state.capped && <TalkLine>{t('talk.capped')}</TalkLine>}
      </>
    )
  }
  if (state.phase === 'retry') return <TalkLine>{t('talk.retry')}</TalkLine>
  if (state.phase === 'failed') return <TalkLine>{t('talk.failed')}</TalkLine>
  if (state.phase === 'ready' && hint) {
    return <TalkLine>{t('talk.hint')}</TalkLine>
  }
  return null
}

function announcement(
  state: TalkState,
  t: ReturnType<typeof useTranslation>['t'],
): string {
  switch (state.phase) {
    case 'starting':
      return t('talk.starting')
    case 'listening':
      return t('talk.listening')
    case 'transcribing':
      return t('talk.transcribing')
    case 'review':
      return t('talk.landed')
    case 'retry':
      return t('talk.retry')
    case 'failed':
      return t('talk.failed')
    case 'off':
      return t('talk.offTitle')
    case 'denied':
      return t('talk.deniedTitle')
    case 'ready':
      return ''
  }
}

import '@/i18n/setup'

import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'

import { ListeningBar } from '@/features/chat/voice/listening-bar'
import type { TalkState } from '@/features/chat/voice/talk'
import { applyLanguage } from '@/i18n/setup'
import { aFakeStream } from '@/test/media'

function renderBar(state: TalkState) {
  const onStop = vi.fn()
  render(
    <ListeningBar
      state={state}
      stream={aFakeStream().stream}
      onStop={onStop}
    />,
  )
  return { onStop }
}

/** Matches the reduced motion query alone, as a phone set to it does. */
function preferReducedMotion() {
  vi.stubGlobal('matchMedia', (query: string) => ({
    matches: query === '(prefers-reduced-motion: reduce)',
    addEventListener: () => undefined,
    removeEventListener: () => undefined,
  }))
}

/** Matches the width query alone, as a tablet or a laptop window does. */
function widenTo480() {
  vi.stubGlobal('matchMedia', (query: string) => ({
    matches: query === '(min-width: 480px)',
    addEventListener: () => undefined,
    removeEventListener: () => undefined,
  }))
}

/**
 * An audio context hearing a loud voice, and one animation frame, which is
 * all a level read needs to show.
 */
function hearLoudVoice() {
  class LoudContext {
    resume = () => Promise.resolve()
    close = () => Promise.resolve()
    createMediaStreamSource = () => ({
      connect: () => undefined,
      disconnect: () => undefined,
    })
    createAnalyser = () => ({
      fftSize: 0,
      getByteTimeDomainData: (samples: Uint8Array) => samples.fill(255),
    })
  }
  let frames = 0
  vi.stubGlobal('AudioContext', LoudContext)
  vi.stubGlobal('requestAnimationFrame', (tick: (time: number) => void) => {
    frames += 1
    if (frames === 1) setTimeout(() => tick(0), 0)
    return frames
  })
  vi.stubGlobal('cancelAnimationFrame', () => undefined)
}

beforeEach(async () => {
  await applyLanguage('en')
})

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('ListeningBar', () => {
  it('says the mic is opening, with Stop to cancel', async () => {
    const user = userEvent.setup()
    const { onStop } = renderBar({ phase: 'starting' })

    expect(screen.getByText('Opening the microphone…')).toBeInTheDocument()
    await user.click(
      screen.getByRole('button', { name: 'Stop and write it down' }),
    )

    expect(onStop).toHaveBeenCalledOnce()
  })

  it('says it is listening beside the level bar and Stop', () => {
    renderBar({ phase: 'listening' })

    expect(screen.getByText('Listening…')).toBeInTheDocument()
    expect(screen.getByTestId('level-bar')).toBeInTheDocument()
    expect(
      screen.getByRole('button', { name: 'Stop and write it down' }),
    ).toBeInTheDocument()
  })

  it('draws Stop as an icon alone on a phone', () => {
    renderBar({ phase: 'listening' })

    const stop = screen.getByRole('button', { name: 'Stop and write it down' })

    expect(stop).toHaveTextContent('')
  })

  it('writes Stop beside its icon from 480 wide', () => {
    widenTo480()
    renderBar({ phase: 'listening' })

    const stop = screen.getByRole('button', { name: 'Stop and write it down' })

    expect(stop).toHaveTextContent('Stop')
  })

  it('writes Dừng in Vietnamese, inside the button name', async () => {
    await applyLanguage('vi')
    widenTo480()
    renderBar({ phase: 'listening' })

    const stop = screen.getByRole('button', { name: 'Dừng và ghi lại' })

    expect(stop).toHaveTextContent('Dừng')
  })

  it('says it is writing down, with no Stop', () => {
    renderBar({ phase: 'transcribing', capped: false, slow: false })

    expect(screen.getByText('Writing down what you said…')).toBeInTheDocument()
    expect(screen.queryByRole('button')).toBeNull()
  })

  it('says a slow first clip takes longer and a capped one stopped at a minute', () => {
    renderBar({ phase: 'transcribing', capped: true, slow: true })

    expect(screen.getByText('Stopped at one minute.')).toBeInTheDocument()
    expect(
      screen.getByText('The first one after a break takes a little longer.'),
    ).toBeInTheDocument()
  })

  it('reads the level once the opening mic starts listening', async () => {
    hearLoudVoice()
    const { stream } = aFakeStream()
    const bar = (state: TalkState) => (
      <ListeningBar state={state} stream={stream} onStop={() => undefined} />
    )
    const { rerender } = render(bar({ phase: 'starting' }))

    rerender(bar({ phase: 'listening' }))

    await waitFor(() =>
      expect(
        screen.getByTestId('level-bar').style.getPropertyValue('--level'),
      ).toBe('1'),
    )
  })

  it('holds the bar and the dot still under reduced motion', () => {
    preferReducedMotion()
    renderBar({ phase: 'listening' })

    expect(screen.getByTestId('level-bar')).toHaveAttribute(
      'data-still',
      'true',
    )
  })
})

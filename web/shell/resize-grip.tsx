import {
  type KeyboardEvent,
  type PointerEvent,
  useEffect,
  useRef,
  useState,
} from 'react'

import { cn } from '@/lib/utils'

interface ResizeGripProps {
  label: string
  /**
   * The panel edge the grip sits on, `end` being the sidebar's right edge,
   * which widens rightward, and `start` the chat's left edge, which widens
   * leftward.
   */
  edge: 'start' | 'end'
  width: number
  min: number
  /** The most a drag or an arrow reaches now, which the page's floor can lower. */
  max: number
  /** The range's own most, which End keeps even when the floor caps the render. */
  rangeMax: number
  /** The width Enter and a double-click return to. */
  initial: number
  /** The id of the panel the grip resizes. */
  controls: string
  /** Called on every pointer move, to paint the width with no render. */
  onPreview: (width: number) => void
  /** Called once a drag ends or a key moves the grip, to keep the width. */
  onCommit: (width: number) => void
}

const keyStep = 16

interface Drag {
  pointerId: number
  startX: number
  startWidth: number
  width: number
}

/**
 * The drag strip on a panel edge, a window splitter that a pointer drags,
 * the arrow keys step, and Enter or a double-click resets.
 */
export function ResizeGrip({
  label,
  edge,
  width,
  min,
  max,
  rangeMax,
  initial,
  controls,
  onPreview,
  onCommit,
}: ResizeGripProps) {
  const drag = useRef<Drag | null>(null)
  const [dragWidth, setDragWidth] = useState<number | null>(null)
  const grows = edge === 'end' ? 1 : -1

  // An unmount mid-drag still hands text selection back to the page.
  useEffect(() => () => endSelectionLock(), [])

  function clamp(next: number) {
    return Math.min(max, Math.max(min, Math.round(next)))
  }

  function onPointerDown(event: PointerEvent<HTMLDivElement>) {
    if (event.button !== 0) return
    event.preventDefault()
    event.currentTarget.focus({ focusVisible: false } as FocusOptions)
    event.currentTarget.setPointerCapture(event.pointerId)
    drag.current = {
      pointerId: event.pointerId,
      startX: event.clientX,
      startWidth: width,
      width,
    }
    startSelectionLock()
  }

  function onPointerMove(event: PointerEvent<HTMLDivElement>) {
    const current = drag.current
    if (current === null || current.pointerId !== event.pointerId) return
    const next = clamp(
      current.startWidth + (event.clientX - current.startX) * grows,
    )
    if (next === current.width) return
    current.width = next
    setDragWidth(next)
    onPreview(next)
  }

  // A release, a cancel, or a release outside the window all end here.
  function onLostPointerCapture() {
    const current = drag.current
    drag.current = null
    endSelectionLock()
    setDragWidth(null)
    if (current !== null && current.width !== current.startWidth) {
      onCommit(current.width)
    }
  }

  function onKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    const next = keyTarget(event.key)
    if (next === null) return
    event.preventDefault()
    if (next !== width) onCommit(next)
  }

  function keyTarget(key: string): number | null {
    switch (key) {
      case 'ArrowRight':
        return clamp(width + keyStep * grows)
      case 'ArrowLeft':
        return clamp(width - keyStep * grows)
      case 'Home':
        return min
      case 'End':
        return rangeMax
      case 'Enter':
        return initial
      default:
        return null
    }
  }

  const dragging = dragWidth !== null

  return (
    <div
      role="separator"
      tabIndex={0}
      aria-label={label}
      aria-controls={controls}
      aria-orientation="vertical"
      aria-valuenow={dragWidth ?? width}
      aria-valuemin={min}
      aria-valuemax={max}
      data-dragging={dragging || undefined}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onLostPointerCapture={onLostPointerCapture}
      onDoubleClick={() => onCommit(initial)}
      onKeyDown={onKeyDown}
      className={cn(
        // 16px centered on a mouse, and 32px under a finger reaching 6px in.
        'group absolute inset-y-0 z-10 flex w-[16px] cursor-col-resize touch-none justify-center outline-none select-none pointer-coarse:w-[32px]',
        edge === 'end'
          ? '-right-[8px] pointer-coarse:-right-[26px] pointer-coarse:justify-start pointer-coarse:pl-[4px]'
          : '-left-[8px] pointer-coarse:-left-[26px] pointer-coarse:justify-end pointer-coarse:pr-[4px]',
      )}
    >
      <span
        aria-hidden="true"
        className="h-full w-[3px] rounded-full transition-colors group-hover:bg-border group-focus-visible:bg-primary group-data-dragging:bg-primary motion-reduce:transition-none"
      />
    </div>
  )
}

function startSelectionLock() {
  document.documentElement.style.userSelect = 'none'
  document.documentElement.style.cursor = 'col-resize'
}

function endSelectionLock() {
  document.documentElement.style.userSelect = ''
  document.documentElement.style.cursor = ''
}

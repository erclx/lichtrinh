import {
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  useSyncExternalStore,
} from 'react'
import { useTranslation } from 'react-i18next'
import { Outlet, useLocation, useMatch } from 'react-router'

import { useUndoDock } from '@/components/undo-context'
import { ChatDock } from '@/features/chat/chat-dock'
import { DockedField } from '@/features/chat/talk-bar'
import { useMediaQuery } from '@/hooks/use-media-query'
import { cn } from '@/lib/utils'
import { useOnline } from '@/offline/connection'
import { OfflineCard } from '@/offline/offline-card'
import { PracticeBar } from '@/practice/practice-bar'
import { usePracticeMode } from '@/practice/practice-context'
import { Coach } from '@/practice/tutorial'
import { usePracticeBoundary } from '@/practice/use-practice-boundary'
import { useCoachedAct } from '@/practice/use-tutorial'
import { useSession } from '@/session/session-context'
import { visibleDestinations } from '@/shell/destinations'
import { HiddenNav, Rail, Sidebar, Tabs } from '@/shell/nav'
import { pageWidthOf, pageWidths } from '@/shell/page-width'
import {
  chatPanel,
  fitPanels,
  narrowNavBelow,
  navPanel,
  pageFloor,
  type PanelRange,
  readWidth,
  storeWidth,
} from '@/shell/panel-width'
import { ResizeGrip } from '@/shell/resize-grip'
import { takeRelease } from '@/update/take-release'

const navHiddenKey = 'lichtrinh.navHidden'
const chatClosedKey = 'lichtrinh.chatClosed'

// Storage can throw in a private window, where each choice opens at its
// default and still holds for the visit.
function readFlag(key: string): boolean {
  try {
    return localStorage.getItem(key) === 'true'
  } catch {
    return false
  }
}

function storeFlag(key: string, value: boolean) {
  try {
    localStorage.setItem(key, String(value))
  } catch {
    // The choice still holds for this visit.
  }
}

function subscribeResize(onChange: () => void) {
  window.addEventListener('resize', onChange)
  return () => window.removeEventListener('resize', onChange)
}

function useViewportWidth(): number {
  return useSyncExternalStore(
    subscribeResize,
    () => window.innerWidth,
    () => 0,
  )
}

// A drag paints through these with no render, and every render repaints them
// from state, so the two ways never disagree after a commit.
function paintNav(frame: HTMLElement, width: number) {
  frame.style.setProperty('--nav-width', `${width}px`)
  frame.toggleAttribute('data-nav-narrow', width < narrowNavBelow)
}

function paintChat(frame: HTMLElement, width: number) {
  frame.style.setProperty('--chat-width', `${width}px`)
}

/**
 * The frame around every signed-in page: the nav, `main`, the gutters, the
 * chat panels and docked field, the slot the undo toast takes, and while
 * practice is on, its bar above the page and the tutorial's coach.
 */
export function AppShell() {
  const { t } = useTranslation()
  const { user } = useSession()
  const online = useOnline()
  const [navHidden, setNavHidden] = useState(() => readFlag(navHiddenKey))
  const [chatClosed, setChatClosed] = useState(() => readFlag(chatClosedKey))
  const [sheetOpen, setSheetOpen] = useState(false)
  // Set by a press, so a dock open from load offers a chat rather than starting one.
  const [dockPressed, setDockPressed] = useState(false)
  const [navWidth, setNavWidth] = useState(() => readWidth(navPanel))
  const [chatWidth, setChatWidth] = useState(() => readWidth(chatPanel))
  const frameRef = useRef<HTMLDivElement>(null)
  const navId = useId()
  const chatId = useId()
  const hideRef = useRef<HTMLButtonElement>(null)
  const showRef = useRef<HTMLButtonElement>(null)
  const fieldRef = useRef<HTMLButtonElement>(null)
  // Set only by a press, so a reload that restores the choice moves no focus.
  const focusAfterToggle = useRef(false)
  const focusField = useRef(false)
  const wide = useMediaQuery('(min-width: 1024px)')
  const roomy = useMediaQuery('(min-width: 480px)')
  const onChats = useMatch('/chats/*') !== null
  const onThread = useMatch('/chats/:chatId') !== null
  const onNewEntry = useMatch('/entries/new') !== null
  const onEntryEdit = useMatch('/entries/:entryId/edit') !== null
  const { pathname } = useLocation()
  const { shown: toastShown, setSlot } = useUndoDock()
  const practice = usePracticeMode()
  const coached = useCoachedAct()
  usePracticeBoundary()

  // The chat pages hold the thread, so the dock and field stand aside there.
  const chat = user?.canChat === true && !onChats
  const dockOpen = chat && wide && !chatClosed
  const sheetShown = chat && roomy && !wide && sheetOpen
  // The entry form keeps the foot for Save, and a toast takes the field's place.
  const fieldShown = chat && !dockOpen && !onNewEntry && !onEntryEdit
  const docked = fieldShown || toastShown

  const viewport = useViewportWidth()
  const fitted = fitPanels({
    nav: navHidden ? null : navWidth,
    chat: dockOpen ? chatWidth : null,
    viewport,
  })
  const shownNav = fitted.nav ?? navWidth
  const shownChat = fitted.chat ?? chatWidth
  // Each grip may take what the page's floor leaves beside the other panel.
  const room = viewport - pageFloor
  const navMax = Math.max(
    navPanel.min,
    Math.min(navPanel.max, room - (dockOpen ? chatPanel.min : 0)),
  )
  const chatMax = Math.max(
    chatPanel.min,
    Math.min(chatPanel.max, room - (fitted.nav ?? 0)),
  )

  useLayoutEffect(() => {
    const frame = frameRef.current
    if (frame === null) return
    paintNav(frame, shownNav)
    paintChat(frame, shownChat)
  }, [shownNav, shownChat])

  function previewNav(width: number) {
    if (frameRef.current !== null) paintNav(frameRef.current, width)
  }

  function previewChat(width: number) {
    if (frameRef.current !== null) paintChat(frameRef.current, width)
  }

  function commitWidth(
    range: PanelRange,
    set: (width: number) => void,
    width: number,
  ) {
    storeWidth(range, width)
    set(width)
  }

  // A new screen cuts off no reading, so a tapped page follows a release here.
  useEffect(() => {
    void takeRelease()
  }, [pathname])

  useEffect(() => {
    if (!focusAfterToggle.current) return
    focusAfterToggle.current = false
    ;(navHidden ? showRef : hideRef).current?.focus()
  }, [navHidden])

  useEffect(() => {
    if (!focusField.current || dockOpen || sheetShown) return
    focusField.current = false
    fieldRef.current?.focus()
  }, [dockOpen, sheetShown])

  function toggleNav(hidden: boolean) {
    focusAfterToggle.current = true
    storeFlag(navHiddenKey, hidden)
    setNavHidden(hidden)
  }

  function openChat() {
    if (wide) {
      storeFlag(chatClosedKey, false)
      setChatClosed(false)
      setDockPressed(true)
    } else {
      setSheetOpen(true)
    }
  }

  function closeChat() {
    focusField.current = true
    if (wide) {
      storeFlag(chatClosedKey, true)
      setChatClosed(true)
    } else {
      setSheetOpen(false)
    }
  }

  const nav = visibleDestinations(user?.role ?? 'member')
  // Below 1024 Settings lists the admin pages, so rail and tabs keep to main.
  const main = nav.filter(({ group }) => group === 'main')

  return (
    <div
      ref={frameRef}
      data-coach={coached ?? undefined}
      className="flex min-h-svh flex-col bg-background text-foreground min-[480px]:flex-row"
    >
      {!navHidden && (
        <Sidebar
          id={navId}
          destinations={nav}
          onHide={() => toggleNav(true)}
          hideRef={hideRef}
          narrow={shownNav < narrowNavBelow}
          grip={
            <ResizeGrip
              label={t('shell.resizeNav')}
              edge="end"
              width={shownNav}
              min={navPanel.min}
              max={navMax}
              rangeMax={navPanel.max}
              initial={navPanel.initial}
              controls={navId}
              onPreview={previewNav}
              onCommit={(width) => commitWidth(navPanel, setNavWidth, width)}
            />
          }
        />
      )}
      {navHidden && (
        <HiddenNav onShow={() => toggleNav(false)} showRef={showRef} />
      )}
      <Rail destinations={main} />
      <div className="flex min-w-0 flex-1 flex-col">
        {practice && <PracticeBar />}
        <main className="flex-1 pb-6 px-gutter min-[480px]:px-gutter-tablet lg:px-gutter-desktop">
          <div
            className={cn('mx-auto w-full', pageWidths[pageWidthOf(pathname)])}
          >
            {!online && <OfflineCard />}
            <Outlet />
          </div>
        </main>
        {/* Above the tabs on a phone, and at the content's foot from 480
            wide, between the nav and the chat dock. */}
        <div
          className={cn(
            'pointer-events-none sticky z-10 px-gutter min-[480px]:bottom-0 min-[480px]:px-gutter-tablet lg:px-gutter-desktop',
            onThread
              ? 'bottom-0'
              : 'bottom-[max(--spacing(24.5),calc(--spacing(21)+env(safe-area-inset-bottom)))]',
            docked &&
              'pt-2 pb-3 min-[480px]:pb-[max(--spacing(4),env(safe-area-inset-bottom))]',
            // Over the sheet, which would hide a toast under it.
            toastShown && 'z-40',
          )}
        >
          {/* The entry form and the chat pages keep the foot for Save and the
              composer, so the coach stands aside there as the field does. */}
          {!onNewEntry && !onEntryEdit && !onChats && (
            <div className="pointer-events-auto pb-2 empty:hidden">
              <Coach />
            </div>
          )}
          {fieldShown && !toastShown && (
            <div className="pointer-events-auto">
              <DockedField
                onOpenPanel={openChat}
                fieldRef={fieldRef}
                admin={user?.role === 'admin'}
              />
            </div>
          )}
          <div ref={setSlot} />
        </div>
      </div>
      {dockOpen && (
        <ChatDock
          id={chatId}
          variant="dock"
          pressed={dockPressed}
          onClose={closeChat}
          grip={
            <ResizeGrip
              label={t('shell.resizeChat')}
              edge="start"
              width={shownChat}
              min={chatPanel.min}
              max={chatMax}
              rangeMax={chatPanel.max}
              initial={chatPanel.initial}
              controls={chatId}
              onPreview={previewChat}
              onCommit={(width) => commitWidth(chatPanel, setChatWidth, width)}
            />
          }
        />
      )}
      {sheetShown && <ChatDock variant="sheet" pressed onClose={closeChat} />}
      {/* Three tabs fit a 320 wide phone. A chat's page keeps the foot for its
          composer, as the chat frames draw it. */}
      {!onThread && <Tabs destinations={main} />}
    </div>
  )
}

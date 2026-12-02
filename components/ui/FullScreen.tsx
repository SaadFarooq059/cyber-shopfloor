'use client';

/**
 * Full-screen mode for a 3D scene and the panels that go with it (the factory, the scenario player, Modules B and C).
 *
 * The page marks its scene's outermost wrapper with `data-fs-scene`. In full screen the root fills the screen, the
 * scene fills it behind everything, and the rest of the root's content (choices, inspector, layers, search…) becomes
 * a scrollable overlay panel on the right that can be hidden. Only classes and attributes change, so nothing
 * remounts: the 3D canvas resizes itself and keeps its state (no reload, effects keep playing).
 *
 * Uses the Fullscreen API on the whole document (so anything rendered outside the root, such as a native dialog,
 * stays visible, and moving to the next step of a module keeps full screen); the root is then a fixed layer over the
 * page. Where the API isn't available or is refused (iPhone Safari), the root expands to fill the window instead.
 * Following a link inside the full-screen view carries full screen over to the next page's FullScreenRoot; if the
 * next page has none, full screen ends. The page behind never scrolls while full screen is on. The F key (Shift+F in trainer mode, where F shows feedback) or the button toggle it; Esc
 * or the button leaves. Focus moves into the full-screen view, stays there (Tab wraps), and returns to where it was
 * on exit. Native dialogs opened on top (the scenario overlay) still get focus.
 */
import { createContext, useCallback, useContext, useEffect, useId, useRef, useState, type ReactNode } from 'react';
import { Maximize2, Minimize2 } from 'lucide-react';
import { markFullScreenExit } from '@/lib/client/fullscreenState';

export type FullScreenMode = 'native' | 'expanded' | null;
export type Shortcut = 'f' | 'shift+f' | null;

type Ctl = { mode: FullScreenMode; toggle: () => void; shortcut: Shortcut };
const FullScreenContext = createContext<Ctl | null>(null);
export const useFullScreenControl = () => useContext(FullScreenContext);

const FOCUSABLE = 'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"]), summary';

function typing(t: EventTarget | null): boolean {
  const el = t as HTMLElement | null;
  return !!el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.tagName === 'SELECT' || el.isContentEditable);
}
/** An open dialog this view isn't inside (e.g. the scenario overlay over the factory): it gets the keys and focus. */
const dialogOver = (root: HTMLElement | null) => [...document.querySelectorAll('dialog[open]')].find((d) => !root || !d.contains(root)) ?? null;

/** Matches the shortcut: F (no modifiers), or Shift+F. */
export function isFullScreenKey(e: Pick<KeyboardEvent, 'key' | 'shiftKey' | 'ctrlKey' | 'metaKey' | 'altKey'>, shortcut: Shortcut): boolean {
  if (!shortcut || e.ctrlKey || e.metaKey || e.altKey || e.key.toLowerCase() !== 'f') return false;
  return shortcut === 'shift+f' ? e.shiftKey : !e.shiftKey;
}

/**
 * Full screen handed from a root that unmounted while active (a link was followed) to the next page's root. If no
 * root picks it up in time, full screen ends.
 */
const CARRY_MS = 2000;
let carried: { mode: Exclude<FullScreenMode, null>; at: number } | null = null;
let releaseTimer: ReturnType<typeof setTimeout> | null = null;
/** A leave that the browser hasn't finished yet (entering again must wait for it, or it would undo the new entry). */
let leaving: Promise<void> | null = null;
function leaveBrowserFullScreen() {
  if (!document.fullscreenElement) return;
  const p = document
    .exitFullscreen()
    .catch(() => undefined)
    .finally(() => {
      if (leaving === p) leaving = null;
    });
  leaving = p;
}
const now = () => (typeof performance === 'undefined' ? Date.now() : performance.now());
/** The mode a page arriving from a full-screen page should start in (no side effects: safe in a state initialiser). */
function peekCarried(): FullScreenMode {
  if (typeof document === 'undefined' || !carried || now() - carried.at > CARRY_MS) return null;
  if (carried.mode === 'native' && !document.fullscreenElement) return null;
  return carried.mode;
}
/** Roots mounted on the next page, waiting to pick up full screen (the old page's root unmounts in the same commit). */
const waiting = new Set<() => void>();
function claimCarried(): void {
  carried = null;
  if (releaseTimer) clearTimeout(releaseTimer);
  releaseTimer = null;
}

export function useFullScreen(ref: React.RefObject<HTMLElement | null>, shortcut: Shortcut) {
  // Arriving from a page that was full screen (a link inside the view was followed) starts full screen.
  const [mode, setMode] = useState<FullScreenMode>(peekCarried);
  const arrived = useRef(mode);
  // Counts visits to full screen (state that belongs to one visit, such as a hidden panel, keys on it).
  const [visit, setVisit] = useState(() => (peekCarried() ? 1 : 0));
  const returnTo = useRef<HTMLElement | null>(null);
  const modeRef = useRef<FullScreenMode>(mode);
  useEffect(() => {
    modeRef.current = mode;
  }, [mode]);

  const enter = useCallback(async () => {
    const el = ref.current;
    if (!el || modeRef.current) return;
    returnTo.current = document.activeElement as HTMLElement | null;
    setVisit((v) => v + 1);
    const doc = document.documentElement;
    if (document.fullscreenEnabled && doc.requestFullscreen) {
      try {
        if (leaving) await leaving;
        if (!document.fullscreenElement) await doc.requestFullscreen({ navigationUI: 'hide' });
        setMode('native');
        return;
      } catch {
        /* refused (no user gesture, policy, iPhone): expand within the window instead */
      }
    }
    setMode('expanded');
  }, [ref]);
  const exit = useCallback(() => {
    if (!modeRef.current) return;
    markFullScreenExit();
    leaveBrowserFullScreen();
    setMode(null);
  }, []);
  const toggle = useCallback(() => (modeRef.current ? exit() : void enter()), [enter, exit]);

  // The browser left full screen (Esc, or its own controls).
  useEffect(() => {
    const onChange = () => {
      if (!document.fullscreenElement && modeRef.current === 'native') {
        markFullScreenExit();
        setMode(null);
      }
    };
    document.addEventListener('fullscreenchange', onChange);
    return () => document.removeEventListener('fullscreenchange', onChange);
  }, []);

  useEffect(() => {
    if (arrived.current) claimCarried();
    // The old page's root may hand over only after this one mounted (same commit): pick it up then.
    const pickUp = () => {
      const m = peekCarried();
      if (!m || modeRef.current) return;
      claimCarried();
      returnTo.current = null;
      setVisit((v) => v + 1);
      setMode(m);
    };
    waiting.add(pickUp);
    queueMicrotask(pickUp);
    return () => {
      waiting.delete(pickUp);
      // Leaving the page while full screen: hand it to the next page's root, or end it if there is none.
      const m = modeRef.current;
      if (!m) return;
      carried = { mode: m, at: now() };
      if (releaseTimer) clearTimeout(releaseTimer);
      releaseTimer = setTimeout(() => {
        releaseTimer = null;
        if (!carried) return;
        carried = null;
        markFullScreenExit();
        leaveBrowserFullScreen();
      }, CARRY_MS);
      for (const w of waiting) w();
    };
  }, []);

  // Focus: into the view on entering, back where it was on leaving (or to the Full screen button).
  const was = useRef<FullScreenMode>(null);
  useEffect(() => {
    const root = ref.current;
    if (mode && !was.current) root?.querySelector<HTMLElement>('[data-fs-exit]')?.focus();
    if (!mode && was.current) {
      const back = returnTo.current && returnTo.current.isConnected ? returnTo.current : root?.querySelector<HTMLElement>('[data-fs-enter]');
      back?.focus?.();
    }
    was.current = mode;
  }, [mode, ref]);

  // The page behind doesn't scroll while full screen is on (the panel scrolls on its own).
  useEffect(() => {
    if (!mode) return;
    const html = document.documentElement;
    const prev = [html.style.overflow, document.body.style.overflow];
    html.style.overflow = 'hidden';
    document.body.style.overflow = 'hidden';
    return () => {
      html.style.overflow = prev[0]!;
      document.body.style.overflow = prev[1]!;
    };
  }, [mode]);

  // Keys: the shortcut toggles; Esc leaves the expanded view (the browser handles Esc in native full screen); Tab wraps.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const root = ref.current;
      if (!root) return;
      const active = modeRef.current;
      if (isFullScreenKey(e, shortcut) && !typing(e.target) && !dialogOver(root)) {
        e.preventDefault();
        e.stopImmediatePropagation();
        toggle();
        return;
      }
      if (!active) return;
      if (e.key === 'Escape' && active === 'expanded' && !dialogOver(root) && !e.defaultPrevented) {
        e.preventDefault();
        e.stopImmediatePropagation();
        exit();
        return;
      }
      if (e.key === 'Tab' && !dialogOver(root)) {
        const items = [...root.querySelectorAll<HTMLElement>(FOCUSABLE)].filter((el) => el.offsetParent !== null || el === document.activeElement);
        if (!items.length) return;
        const first = items[0]!;
        const last = items[items.length - 1]!;
        const inside = root.contains(document.activeElement);
        if (e.shiftKey && (document.activeElement === first || !inside)) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && (document.activeElement === last || !inside)) {
          e.preventDefault();
          first.focus();
        }
      }
    };
    // Focus that escapes (a click on the page behind in expanded mode) comes back.
    const onFocus = (e: FocusEvent) => {
      const root = ref.current;
      const t = e.target as Node | null;
      if (!modeRef.current || !root || !t || root.contains(t) || dialogOver(root)?.contains(t)) return;
      root.querySelector<HTMLElement>('[data-fs-exit]')?.focus();
    };
    window.addEventListener('keydown', onKey, true);
    document.addEventListener('focusin', onFocus);
    return () => {
      window.removeEventListener('keydown', onKey, true);
      document.removeEventListener('focusin', onFocus);
    };
  }, [ref, shortcut, toggle, exit]);

  return { mode, enter, exit, toggle, visit };
}

/** The "Full screen" button, for use anywhere inside a FullScreenRoot (e.g. in a toolbar). */
export function FullScreenButton({ className = '' }: { className?: string }) {
  const ctl = useFullScreenControl();
  if (!ctl) return null;
  // Hidden (not removed) in full screen, so focus can come back to this very button afterwards.
  return (
    <button type="button" className={`btn btn-sm ${className}`} data-fs-enter="" hidden={!!ctl.mode} onClick={ctl.toggle} aria-keyshortcuts={ctl.shortcut === 'shift+f' ? 'Shift+F' : ctl.shortcut ? 'F' : undefined}>
      <Maximize2 size={16} aria-hidden="true" />
      Full screen
      {ctl.shortcut && <kbd className="mono text-xs text-muted">{ctl.shortcut === 'shift+f' ? '⇧F' : 'F'}</kbd>}
    </button>
  );
}

/**
 * Wraps a scene and its panels. `bar` shows the Full screen button above the content (pages that put it in their own
 * toolbar use FullScreenButton instead and pass bar={false}).
 */
export function FullScreenRoot({
  label,
  shortcut = 'f',
  bar = true,
  className = '',
  children,
}: {
  label: string;
  shortcut?: Shortcut;
  bar?: boolean;
  className?: string;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const { mode, toggle, exit, visit } = useFullScreen(ref, shortcut);
  // The panel is hidden only for the full-screen visit it was hidden in.
  const [collapsedIn, setCollapsedIn] = useState<number | null>(null);
  const collapsed = !!mode && collapsedIn === visit;
  const setCollapsed = (f: (c: boolean) => boolean) => setCollapsedIn(f(collapsed) ? visit : null);
  const panelId = useId();
  return (
    <FullScreenContext.Provider value={{ mode, toggle, shortcut }}>
      <div
        ref={ref}
        className={mode ? '' : className}
        data-fs-root=""
        data-fs={mode ?? undefined}
        data-fs-collapsed={mode && collapsed ? '' : undefined}
        data-testid="fs-root"
        {...(mode ? { role: 'region', 'aria-label': `${label}, full screen` } : {})}
      >
        {mode ? (
          <div data-fs-bar="" className="flex flex-wrap justify-end gap-2">
            <button type="button" className="btn btn-sm bg-surface" data-fs-hide="" aria-expanded={!collapsed} aria-controls={panelId} onClick={() => setCollapsed((c) => !c)}>
              {collapsed ? 'Show panel' : 'Hide panel'}
            </button>
            <button type="button" className="btn btn-sm btn-primary" data-fs-exit="" onClick={exit}>
              <Minimize2 size={16} aria-hidden="true" />
              Exit full screen
            </button>
          </div>
        ) : (
          bar && (
            <div className="mb-2 flex justify-end">
              <FullScreenButton />
            </div>
          )
        )}
        <div data-fs-panel="" id={panelId}>
          {children}
        </div>
      </div>
    </FullScreenContext.Provider>
  );
}

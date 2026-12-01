'use client';

/**
 * Full-screen mode for a 3D scene and the panels that go with it (the factory, the scenario player, Modules B and C).
 *
 * The page marks its scene's outermost wrapper with `data-fs-scene`. In full screen the root fills the screen, the
 * scene fills it behind everything, and the rest of the root's content (choices, inspector, layers, search…) becomes
 * a scrollable overlay panel on the right that can be hidden. Only classes and attributes change, so nothing
 * remounts: the 3D canvas resizes itself and keeps its state (no reload, effects keep playing).
 *
 * Uses the Fullscreen API on the root; where that isn't available or is refused (iPhone Safari), the root expands to
 * fill the window instead. The F key (Shift+F in trainer mode, where F shows feedback) or the button toggle it; Esc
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

export function useFullScreen(ref: React.RefObject<HTMLElement | null>, shortcut: Shortcut) {
  const [mode, setMode] = useState<FullScreenMode>(null);
  // Counts visits to full screen (state that belongs to one visit, such as a hidden panel, keys on it).
  const [visit, setVisit] = useState(0);
  const returnTo = useRef<HTMLElement | null>(null);
  const modeRef = useRef<FullScreenMode>(null);
  useEffect(() => {
    modeRef.current = mode;
  }, [mode]);

  const enter = useCallback(async () => {
    const el = ref.current;
    if (!el || modeRef.current) return;
    returnTo.current = document.activeElement as HTMLElement | null;
    setVisit((v) => v + 1);
    if (document.fullscreenEnabled && el.requestFullscreen) {
      try {
        await el.requestFullscreen({ navigationUI: 'hide' });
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
    if (document.fullscreenElement) void document.exitFullscreen().catch(() => undefined);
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

  // Focus: into the view on entering, back where it was on leaving.
  const was = useRef<FullScreenMode>(null);
  useEffect(() => {
    const root = ref.current;
    if (mode && !was.current) root?.querySelector<HTMLElement>('[data-fs-exit]')?.focus();
    if (!mode && was.current) returnTo.current?.focus?.();
    was.current = mode;
  }, [mode, ref]);

  // Expanded mode: the page behind doesn't scroll.
  useEffect(() => {
    if (mode !== 'expanded') return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prev;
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
    <button type="button" className={`btn btn-sm ${className}`} hidden={!!ctl.mode} onClick={ctl.toggle} aria-keyshortcuts={ctl.shortcut === 'shift+f' ? 'Shift+F' : ctl.shortcut ? 'F' : undefined}>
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
            <button type="button" className="btn btn-sm bg-surface" aria-expanded={!collapsed} aria-controls={panelId} onClick={() => setCollapsed((c) => !c)}>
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

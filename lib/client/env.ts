'use client';

import { useSyncExternalStore } from 'react';
import { useMotionSettings } from './motion';

function mediaStore(query: string) {
  return {
    subscribe(onChange: () => void) {
      const mq = window.matchMedia?.(query);
      mq?.addEventListener('change', onChange);
      return () => mq?.removeEventListener('change', onChange);
    },
    get: () => !!window.matchMedia?.(query).matches,
  };
}

const reduced = mediaStore('(prefers-reduced-motion: reduce)');

/** True when the device asks for reduced motion (system setting only). */
export function useSystemReducedMotion(): boolean {
  return useSyncExternalStore(reduced.subscribe, reduced.get, () => false);
}

/** True when the user asks for reduced motion: the system setting or the app's "Reduce motion" (SPEC §12, §16). */
export function usePrefersReducedMotion(): boolean {
  const system = useSystemReducedMotion();
  const { settings } = useMotionSettings();
  return system || settings.reduce;
}

function themeNow(): 'light' | 'dark' {
  const set = document.documentElement.dataset.theme;
  if (set === 'light' || set === 'dark') return set;
  return window.matchMedia?.('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}

function subscribeTheme(onChange: () => void): () => void {
  const obs = new MutationObserver(onChange);
  obs.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
  const mq = window.matchMedia?.('(prefers-color-scheme: dark)');
  mq?.addEventListener('change', onChange);
  return () => {
    obs.disconnect();
    mq?.removeEventListener('change', onChange);
  };
}

/** The theme actually in use (explicit choice or system). Null during static render. */
export function useResolvedTheme(): 'light' | 'dark' | null {
  return useSyncExternalStore<'light' | 'dark' | null>(subscribeTheme, themeNow, () => null);
}

let webgl: boolean | undefined;
let software: boolean | undefined;

/** Whether this browser can create a WebGL context. Checked once and cached. */
export function hasWebGL(): boolean {
  if (webgl !== undefined) return webgl;
  try {
    const c = document.createElement('canvas');
    const gl = (c.getContext('webgl2') || c.getContext('webgl')) as WebGLRenderingContext | null;
    webgl = !!gl;
    // Software rendering (no usable GPU: SwiftShader, llvmpipe…) is slow, so the 3D view starts in low quality.
    const info = gl?.getExtension('WEBGL_debug_renderer_info');
    const name = info && gl ? String(gl.getParameter(info.UNMASKED_RENDERER_WEBGL)) : '';
    software = /swiftshader|llvmpipe|software|softpipe|basic render/i.test(name);
    gl?.getExtension('WEBGL_lose_context')?.loseContext();
  } catch {
    webgl = false;
  }
  return webgl;
}

/** True when WebGL runs in software, without a GPU (checked with hasWebGL). */
export function softwareWebGL(): boolean {
  if (software === undefined) hasWebGL();
  return software ?? false;
}

const noop = () => () => {};

/** WebGL support; null during static render (before we can check). */
export function useWebGL(): boolean | null {
  return useSyncExternalStore<boolean | null>(noop, hasWebGL, () => null);
}

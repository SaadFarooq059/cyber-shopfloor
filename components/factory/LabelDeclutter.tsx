'use client';

import { useFrame, useThree } from '@react-three/fiber';
import { useEffect, useRef } from 'react';

/**
 * Keeps the 3D view's HTML labels from overlapping. After each rendered frame (labels are positioned by drei during
 * the frame), every element marked `data-label` is measured; higher `data-priority` labels keep their place, others
 * are nudged up or down to the nearest free spot. Runs only when the camera, the canvas size or the set of labels
 * changes, and costs one layout read per label.
 */
export function LabelDeclutter({ labels }: { labels: React.RefObject<HTMLElement | null> }) {
  const camera = useThree((s) => s.camera);
  const size = useThree((s) => s.size);
  const last = useRef('');
  const again = useRef(0);
  useEffect(() => () => window.clearTimeout(again.current), []);
  useEffect(() => {
    let live = true;
    void document.fonts?.ready.then(() => {
      if (live) last.current = '';
    });
    return () => {
      live = false;
    };
  }, []);
  // Labels can appear without a new frame (a layer switched on, a hover): watch the label layer too.
  useEffect(() => {
    const root = labels.current;
    if (!root || typeof MutationObserver === 'undefined') return;
    let raf = 0;
    const obs = new MutationObserver(() => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => {
        last.current = '';
        declutter(Array.from(root.querySelectorAll<HTMLElement>('[data-label]')));
      });
    });
    obs.observe(root, { childList: true, subtree: true, characterData: true });
    return () => {
      obs.disconnect();
      cancelAnimationFrame(raf);
    };
  }, [labels]);
  useFrame(() => {
    // drei's <Html> updates its position in its own frame callback: measure once they've all run.
    queueMicrotask(() => {
      const root = labels.current;
      if (!root) return;
      const els = Array.from(root.querySelectorAll<HTMLElement>('[data-label]'));
      const key = `${camera.matrixWorld.elements.map((n) => n.toFixed(3)).join(',')}|${size.width}x${size.height}|${els.map((e) => `${e.dataset.label}:${e.textContent?.length}`).join(',')}`;
      if (key === last.current) return;
      last.current = key;
      declutter(els);
      // Sizes can settle a moment later (web fonts, badges re-rendering): check once more when things are still.
      window.clearTimeout(again.current);
      again.current = window.setTimeout(() => declutter(Array.from(root.querySelectorAll<HTMLElement>('[data-label]'))), 300);
    });
  });
  return null;
}

type Box = { x: number; y: number; w: number; h: number };
const overlap = (a: Box, b: Box, pad = 2) => a.x < b.x + b.w + pad && b.x < a.x + a.w + pad && a.y < b.y + b.h + pad && b.y < a.y + a.h + pad;

export function declutter(els: HTMLElement[]): void {
  const items = els
    .map((el) => {
      const off = Number(el.dataset.off ?? 0);
      const offx = Number(el.dataset.offx ?? 0);
      const r = el.getBoundingClientRect();
      return { el, prio: Number(el.dataset.priority ?? 0), box: { x: r.left - offx, y: r.top - off, w: r.width, h: r.height } };
    })
    .filter((i) => i.box.w > 0 && i.box.h > 0)
    .sort((a, b) => b.prio - a.prio || a.box.y - b.box.y);
  const placed: Box[] = [];
  for (const it of items) {
    const step = it.box.h + 3;
    const side = it.box.w / 2 + 6;
    const candidates: [number, number][] = [[0, 0]];
    for (let k = 1; k <= 5; k++) candidates.push([0, -k * step], [0, k * step], [-side * k, 0], [side * k, 0]);
    let chosen: [number, number] = [0, 0];
    for (const [dx, dy] of candidates) {
      const b = { ...it.box, x: it.box.x + dx, y: it.box.y + dy };
      if (!placed.some((p) => overlap(b, p))) {
        chosen = [dx, dy];
        break;
      }
    }
    const [dx, dy] = chosen;
    placed.push({ ...it.box, x: it.box.x + dx, y: it.box.y + dy });
    const key = `${dx},${dy}`;
    if ((it.el.dataset.offk ?? '0,0') !== key) {
      it.el.dataset.offk = key;
      it.el.dataset.offx = String(dx);
      it.el.dataset.off = String(dy);
      it.el.style.transform = dx || dy ? `translate(${dx}px, ${dy}px)` : '';
      // A thin leader back to the thing the label belongs to, when it had to move up or down.
      if (dy) {
        it.el.dataset.lead = dy < 0 ? 'up' : 'down';
        it.el.style.setProperty('--lead', `${Math.abs(dy) - it.box.h / 2}px`);
      } else delete it.el.dataset.lead;
    }
  }
}

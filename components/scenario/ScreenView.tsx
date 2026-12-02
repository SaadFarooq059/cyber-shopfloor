'use client';

import { Archive, Forward, Mic, Paperclip, PhoneOff, Reply, Send, Star, Video } from './glyphs';
import type { FlagCategory, Step } from '@/lib/schema/scenario';
import { CHANNEL_LABELS, paragraphs } from './labels';
import { MessageBody } from './MessageBody';

type Props = {
  step: Step | undefined;
  tags: Record<string, FlagCategory>;
  onTag: (key: string, category: FlagCategory | null) => void;
  interactive: boolean;
  revealed: boolean;
};

function initials(text: string): string {
  const words = text.replace(/[^A-Za-z\s@]/g, ' ').split(/[\s@.]+/).filter(Boolean);
  return ((words[0]?.[0] ?? '?') + (words[1]?.[0] ?? '')).toUpperCase();
}

function Avatar({ label, tone = 'bg-surface-3 text-fg', size = 'h-10 w-10 text-sm' }: { label: string; tone?: string; size?: string }) {
  return (
    <span className={`inline-flex shrink-0 items-center justify-center rounded-full font-bold ${tone} ${size}`} aria-hidden="true">
      {initials(label)}
    </span>
  );
}

/**
 * The "screen" the character sees (SPEC §7), styled like the real thing (email client, phone, chat, machine HMI)
 * inside the app's grey frame. Decorative chrome is hidden from assistive tech.
 */
export function ScreenView({ step, tags, onTag, interactive, revealed }: Props) {
  if (!step) return null;
  const body = (s: Extract<Step, { type: 'message' }>) => (
    <MessageBody stepId={s.id} body={s.body} flags={s.redFlags ?? []} tags={tags} onTag={onTag} interactive={interactive} revealed={revealed} />
  );

  if (step.type === 'message') {
    switch (step.channel) {
      case 'email':
      case 'letter':
        return (
          <div className="overflow-hidden rounded-[3px] border border-border-strong bg-surface" data-channel="email">
            <div className="flex items-center gap-3 border-b border-border bg-surface-2 px-4 py-2">
              <p className="mono text-xs font-semibold uppercase tracking-wider text-muted">{CHANNEL_LABELS[step.channel]} · Inbox</p>
              <span className="ml-auto flex gap-3 text-muted" aria-hidden="true">
                <Reply size={16} />
                <Forward size={16} />
                <Archive size={16} />
              </span>
            </div>
            <div className="px-4 pb-4 pt-3 sm:px-5">
              {step.subject && <p className="h3">{step.subject}</p>}
              <div className="mt-3 flex items-start gap-3 border-b border-border pb-3">
                <Avatar label={step.from} tone="bg-surface-3 text-fg" />
                <dl className="min-w-0 flex-1 text-sm">
                  <div className="flex flex-wrap gap-x-2">
                    <dt className="sr-only">From</dt>
                    <dd className="font-semibold">{step.from}</dd>
                  </div>
                  <div className="flex gap-2 text-muted">
                    <dt>To</dt>
                    <dd>me</dd>
                  </div>
                </dl>
                <span className="flex items-center gap-2 text-xs text-muted" aria-hidden="true">
                  <Paperclip size={14} /> 09:14 <Star size={14} />
                </span>
              </div>
              <div className="mt-3">{body(step)}</div>
            </div>
          </div>
        );
      case 'phone':
        return (
          <div className="mx-auto max-w-xl overflow-hidden rounded-[14px] border-4 border-[#111111] bg-surface" data-channel="phone">
            <div className="bg-[#1a1a1a] px-5 py-5 text-center text-white">
              <p className="mono text-xs uppercase tracking-[0.18em] text-[#bdbdbd]">Incoming call · 00:42</p>
              <span className="relative mx-auto mt-3 flex h-16 w-16 items-center justify-center" aria-hidden="true">
                <Avatar label={step.from.replace(/^Caller:\s*/i, '')} tone="bg-[#4a4a4a] text-white" size="h-16 w-16 text-lg" />
              </span>
              <p className="mt-3 font-semibold">{step.from}</p>
              <span className="mt-4 flex justify-center gap-4" aria-hidden="true">
                <span className="flex h-10 w-10 items-center justify-center rounded-full bg-white/10"><Mic size={18} /></span>
                <span className="flex h-10 w-10 items-center justify-center rounded-full bg-white/10"><Video size={18} /></span>
                <span className="flex h-10 w-10 items-center justify-center rounded-full bg-[#ef4444]"><PhoneOff size={18} /></span>
              </span>
            </div>
            <div className="px-4 py-4 sm:px-5">
              <p className="eyebrow">What the caller says</p>
              <div className="mt-2 border-l-4 border-fg bg-surface-2 p-3">{body(step)}</div>
            </div>
          </div>
        );
      case 'sms':
        return (
          <div className="mx-auto max-w-md overflow-hidden rounded-[14px] border-4 border-[#111111] bg-surface" data-channel="sms">
            <div className="flex items-center gap-3 border-b border-border bg-surface-2 px-4 py-3">
              <Avatar label={step.from.replace(/^\+/, '')} />
              <div className="min-w-0">
                <p className="truncate font-semibold">{step.from}</p>
                <p className="text-xs text-muted">Text message · now</p>
              </div>
            </div>
            <div className="px-4 py-5">
              <div className="max-w-[92%] rounded-[12px] rounded-tl-none border border-border bg-surface-2 p-3">{body(step)}</div>
            </div>
          </div>
        );
      case 'chat':
        return (
          <div className="overflow-hidden rounded-[3px] border border-border-strong bg-surface" data-channel="chat">
            <div className="flex items-center gap-3 border-b border-border px-4 py-3">
              <Avatar label={step.from} />
              <div className="min-w-0">
                <p className="truncate font-semibold">{step.from}</p>
                <p className="text-xs text-muted">Chat · now</p>
              </div>
            </div>
            <div className="bg-surface-2 px-4 py-5">
              <div className="max-w-[92%] rounded-[10px] rounded-tl-none border border-border bg-surface p-3">{body(step)}</div>
              <p className="mt-1 text-xs text-muted">Delivered 10:02</p>
            </div>
            <div className="flex items-center gap-2 border-t border-border px-4 py-2 text-sm text-muted" aria-hidden="true">
              <span className="flex-1 rounded-full bg-surface-2 px-3 py-1.5">Type a message</span>
              <Send size={18} />
            </div>
          </div>
        );
      default:
        return (
          <div className="border border-border-strong bg-surface p-4 sm:p-5" data-channel="in-person">
            <div className="flex items-center gap-3">
              <Avatar label={step.from} />
              <div>
                <p className="eyebrow">{CHANNEL_LABELS[step.channel]}</p>
                <p className="font-semibold">{step.from}</p>
              </div>
            </div>
            <div className="relative mt-4 border border-border bg-surface-2 p-4 before:absolute before:-top-2 before:left-6 before:h-4 before:w-4 before:rotate-45 before:border-l before:border-t before:border-border before:bg-surface-2">
              {body(step)}
            </div>
          </div>
        );
    }
  }

  if (step.type === 'event') {
    if (step.channel === 'machineHmi') {
      return (
        <div className="rounded-[4px] bg-[#3a3a3a] p-2.5" data-channel="hmi">
          <div className="overflow-hidden border-2 border-[#111111] bg-[#d4d4d4] font-mono text-[#111111]">
            <div className="flex items-center gap-2 border-b border-[#8c8c8c] bg-[#bdbdbd] px-3 py-1.5 text-xs">
              <span>{CHANNEL_LABELS[step.channel]}</span>
              <span className="ml-auto" aria-hidden="true">
                AUTO · LINE 1
              </span>
            </div>
            <div className="flex items-start gap-2 bg-[#f06d0a] px-3 py-2 font-sans font-bold text-[#111111]">
              <span aria-hidden="true">◆</span>
              <span>{step.title}</span>
            </div>
            <div className="px-4 py-3">
              {paragraphs(step.body).map((p, i) => (
                <p key={i} className="mt-1 text-[0.98rem] leading-relaxed first:mt-0">
                  {p}
                </p>
              ))}
            </div>
            <div className="grid grid-cols-4 gap-1.5 border-t border-[#8c8c8c] bg-[#bdbdbd] p-2 text-center text-xs" aria-hidden="true">
              {['START', 'STOP', 'RESET', 'MENU'].map((k) => (
                <span key={k} className="border border-[#6e6e6e] bg-[#e0e0e0] py-1">
                  {k}
                </span>
              ))}
            </div>
          </div>
        </div>
      );
    }
    if (step.channel === 'screen') {
      const alarm = /lock|encrypt|ransom/i.test(step.title);
      return (
        <div className="mx-auto max-w-2xl" data-channel="screen">
          <div className="rounded-[4px] bg-[#1a1a1a] p-2.5">
            <div className={`p-5 ${alarm ? 'bg-[#7f1d1d] text-white' : 'bg-surface text-fg'}`}>
              <p className={`mono flex items-center gap-2 text-xs font-semibold uppercase tracking-wider ${alarm ? 'text-red-100' : 'text-muted'}`}>
                {alarm ? <span aria-hidden="true">▲</span> : null}
                {CHANNEL_LABELS[step.channel]}
              </p>
              <p className="mt-2 text-xl font-bold">{step.title}</p>
              {paragraphs(step.body).map((p, i) => (
                <p key={i} className="mt-2 leading-relaxed">
                  {p}
                </p>
              ))}
            </div>
          </div>
          <div className="mx-auto h-4 w-24 bg-[#1a1a1a]" aria-hidden="true" />
          <div className="mx-auto h-2 w-44 bg-[#1a1a1a]" aria-hidden="true" />
        </div>
      );
    }
    return (
      <div className="border border-border-strong bg-surface p-5" data-channel="observation">
        <p className="eyebrow">{CHANNEL_LABELS[step.channel]}</p>
        <p className="h2 mt-2">{step.title}</p>
        {paragraphs(step.body).map((p, i) => (
          <p key={i} className="mt-2 text-lg leading-relaxed">
            {p}
          </p>
        ))}
      </div>
    );
  }

  if (step.type === 'outcome') {
    return (
      <div className="border border-border-strong border-t-4 border-t-fg bg-surface" data-channel="outcome">
        <div className="p-5">
          <p className="eyebrow">Outcome</p>
          <p className="h2 mt-1">{step.title}</p>
          {paragraphs(step.body).map((p, i) => (
            <p key={i} className="mt-3 text-lg leading-relaxed">
              {p}
            </p>
          ))}
        </div>
      </div>
    );
  }
  return null;
}

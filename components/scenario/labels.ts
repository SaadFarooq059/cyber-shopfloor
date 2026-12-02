import type { FlagCategory, Track } from '@/lib/schema/scenario';
import type { ImpactKey, RoleKey } from '@/lib/schema/common';

export const ROLE_LABELS: Record<RoleKey, string> = {
  allStaff: 'All staff',
  operator: 'Operator',
  engineer: 'Engineer',
  manager: 'Manager',
};

export const IMPACT_LABELS: Record<ImpactKey, string> = {
  people: 'People',
  production: 'Production',
  information: 'Information',
  reputation: 'Reputation',
};

export const FLAG_LABELS: Record<FlagCategory, string> = {
  unexpected: 'Unexpected',
  urgent: 'Urgent',
  unusual: 'Unusual',
  secret: 'Secret',
};

export const CHANNEL_LABELS: Record<string, string> = {
  email: 'Email',
  phone: 'Phone call',
  sms: 'Text message',
  chat: 'Chat message',
  inPerson: 'In person',
  letter: 'Letter',
  machineHmi: 'Machine screen (HMI)',
  screen: 'Computer screen',
  observation: 'What you see',
};

export const TRACK_LABELS: Record<Track, { title: string; blurb: string }> = {
  messages: { title: 'Messages & money', blurb: 'Emails, texts and calls that try to get money or sign-ins out of you.' },
  people: { title: 'People & site', blurb: 'Who gets on site, what they see, and what we show the world.' },
  devices: { title: 'Devices & data', blurb: 'USB sticks, machines, logins, lost kit and information sent to the wrong place.' },
  newtech: { title: 'New technology', blurb: 'AI tools and QR codes: new ways in, same warning signs.' },
};

export const VERDICT_LABELS = {
  best: { text: 'Best choice', icon: '✓', cls: 'bg-ok-soft text-ok-strong' },
  acceptable: { text: 'Acceptable', icon: '~', cls: 'bg-warn-soft text-warn-strong' },
  risky: { text: 'Risky', icon: '✕', cls: 'bg-bad-soft text-bad' },
} as const;

export function paragraphs(text: string): string[] {
  return text.split(/\n\s*\n/).map((p) => p.trim()).filter(Boolean);
}

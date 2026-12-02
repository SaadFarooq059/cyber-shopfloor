import { z } from 'zod';
import { AssetCategory, Id, Text, checkUnique } from './common';

/** Awareness games (content/games/*.json): short rounds, 1–3 minutes, playable solo or in trainer mode. */
export const GAME_KINDS = ['spot', 'inbox', 'links', 'patch', 'remote', 'words'] as const;
export const GAME_IDS = ['G1', 'G2', 'G3', 'G4', 'G5', 'G6'] as const;
export const RED_FLAGS = ['unexpected', 'urgent', 'unusual', 'secret'] as const;
export const SPOT_PROPS = ['note', 'screen', 'usb', 'door', 'person', 'cabinet', 'tablet', 'paper', 'laptop', 'phone'] as const;
export const SPOT_ZONES = ['office', 'production', 'stores'] as const;

/** A learning aid section (e.g. "AW-02"), or "beyond" for points beyond the workshop handout. */
const Ref = z.string().regex(/^(AW-0[1-6][abc]?|CE-0\d(-[A-Z]{2})?|beyond)$/, 'learning aid ref like "AW-02", or "beyond"');
const Option = z.object({ id: Id, label: Text, hint: Text, key: z.string().regex(/^[1-4]$/) });

const base = {
  id: z.enum(GAME_IDS),
  title: Text,
  summary: Text,
  minutes: z.number().int().min(1).max(3),
  intro: Text,
  /** One line for the recap ("what to remember"). */
  takeaway: Text,
};
const itemBase = { id: Id, ref: Ref, explanation: Text };

/** Games where each item gets one of a few answers (the answer must be one of the options). */
function choiceGame<K extends string, I extends z.ZodRawShape>(kind: K, item: I) {
  return z.object({
    ...base,
    kind: z.literal(kind),
    options: z.array(Option).min(2).max(4),
    items: z.array(z.object({ ...itemBase, ...item, answer: Id, accept: z.array(Id).optional() })).min(6),
  });
}

const InboxGame = choiceGame('inbox', {
  channel: z.enum(['email', 'sms', 'chat']),
  from: Text,
  subject: Text.optional(),
  body: Text,
  flags: z.array(z.object({ type: z.enum(RED_FLAGS), quote: Text })),
});
const LinksGame = choiceGame('links', {
  /** Where the link or address was seen. */
  context: Text,
  shown: Text,
  /** The part that gives it away (or proves it genuine), highlighted in the answer. */
  highlight: Text,
});
const RemoteGame = choiceGame('remote', {
  phase: z.enum(['before', 'during', 'after']),
  who: Text,
  request: Text,
  facts: z.array(Text).min(1).max(4),
  /** Which of the four questions decides it. */
  checks: z.array(z.enum(['person', 'expected', 'supervised', 'closed'])).min(1),
});
const WordsGame = choiceGame('words', { candidate: Text }).extend({
  builder: z.object({
    intro: Text,
    /** Words that make a passphrase guessable (lower case); company tokens allowed. */
    obvious: z.array(Text).min(3),
    minLength: z.number().int().min(10).max(30),
    tips: z.array(Text).min(2),
  }),
});

const PatchGame = z.object({
  ...base,
  kind: z.literal('patch'),
  windows: z.array(z.object({ id: Id, label: Text, day: z.number().int().min(0).max(60), stopsProduction: z.boolean(), capacity: z.number().int().min(1).max(20) })).min(2),
  items: z
    .array(
      z.object({
        ...itemBase,
        title: Text,
        device: Text,
        severity: z.enum(['low', 'medium', 'high', 'critical']),
        daysSince: z.number().int().min(0).max(30),
      }),
    )
    .min(5),
});

const Anchor = z.discriminatedUnion('kind', [
  z.object({ kind: z.literal('asset'), category: AssetCategory }),
  z.object({ kind: z.literal('zone'), at: z.enum(['entrance', 'back', 'left', 'right', 'centre']) }),
  z.object({ kind: z.literal('van') }),
]);
const SpotGame = z.object({
  ...base,
  kind: z.literal('spot'),
  options: z.array(Option).length(2),
  scenes: z
    .array(
      z.object({
        zoneType: z.enum(SPOT_ZONES),
        intro: Text,
        spots: z
          .array(
            z.object({
              ...itemBase,
              /** True for a security problem; false for something that is fine (a decoy). */
              hazard: z.boolean(),
              /** Where it is, for the list and screen readers (never gives the answer away). */
              label: Text,
              /** What you see when you look closely. */
              seen: Text,
              prop: z.enum(SPOT_PROPS),
              /** Look of the prop: "bad" shows the problem (an open door, a lit screen), "ok" the safe version. */
              look: z.enum(['bad', 'ok']),
              anchor: Anchor,
              offset: z.tuple([z.number().min(-6).max(6), z.number().min(-6).max(6)]).optional(),
            }),
          )
          .min(10),
      }),
    )
    .min(1),
});

export const GameSchema = z
  .discriminatedUnion('kind', [SpotGame, InboxGame, LinksGame, PatchGame, RemoteGame, WordsGame])
  .superRefine((g, ctx) => {
    if ('options' in g) checkUnique(ctx, g.options, ['options'], 'option');
    if (g.kind === 'spot') {
      g.scenes.forEach((s, i) => {
        checkUnique(ctx, s.spots, ['scenes', i, 'spots'], 'spot');
        const hazards = s.spots.filter((x) => x.hazard).length;
        if (hazards < 8 || hazards > 10) ctx.addIssue({ code: 'custom', path: ['scenes', i, 'spots'], message: `a scene needs 8–10 hazards (found ${hazards})` });
      });
      const zones = g.scenes.map((s) => s.zoneType);
      if (new Set(zones).size !== zones.length) ctx.addIssue({ code: 'custom', path: ['scenes'], message: 'one scene per zone type' });
      return;
    }
    checkUnique(ctx, g.items, ['items'], 'item');
    if (g.kind === 'patch') {
      checkUnique(ctx, g.windows, ['windows'], 'window');
      if (!g.windows.some((w) => !w.stopsProduction)) ctx.addIssue({ code: 'custom', path: ['windows'], message: 'at least one window must not stop production' });
      return;
    }
    const ids = new Set(g.options.map((o) => o.id));
    g.items.forEach((it, i) => {
      if (!ids.has(it.answer)) ctx.addIssue({ code: 'custom', path: ['items', i, 'answer'], message: `answer "${it.answer}" is not an option` });
      it.accept?.forEach((a, j) => !ids.has(a) && ctx.addIssue({ code: 'custom', path: ['items', i, 'accept', j], message: `"${a}" is not an option` }));
    });
    if (g.kind === 'inbox') {
      g.items.forEach((it, i) => {
        const text = `${it.from} ${it.body}`;
        // Fictional senders only: every address and web address uses a .example domain.
        for (const m of text.matchAll(/[\w.-]+@([\w.-]+)|https?:\/\/([\w.-]+)/g)) {
          const host = (m[1] ?? m[2] ?? '').replace(/[.]+$/, '');
          if (!/\.example$/.test(host) && !host.includes('{{')) ctx.addIssue({ code: 'custom', path: ['items', i], message: `"${host}" must be a .example domain` });
        }
      });
    }
  });

export type Game = z.infer<typeof GameSchema>;
export type GameKind = Game['kind'];
export type SpotGame = z.infer<typeof SpotGame>;
export type SpotScene = SpotGame['scenes'][number];
export type Spot = SpotScene['spots'][number];
export type PatchGame = z.infer<typeof PatchGame>;
export type ChoiceGameT = Extract<Game, { kind: 'inbox' | 'links' | 'remote' | 'words' }>;

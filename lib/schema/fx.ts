import { z } from 'zod';
import { parseSelector } from '@/lib/fx/select';

/**
 * Effect cues ("fx") on scenario steps and choices: what the 3D factory shows when the step is reached or the
 * choice is made. Every cue SHOWS a cyber concept (data moving, infection spreading, a machine misbehaving,
 * access being opened or closed). Targets are selectors (lib/fx/select.ts), never names.
 * `label` (optional, tokens allowed) replaces the generated screen-reader text for the cue's first event.
 */
export const Target = z.string().refine((s) => parseSelector(s) !== null, {
  message: 'not a valid fx target: use asset:<zone|any>:<category|any>[:all|:n], supplier:<kind>, person:<role>, people:<zone>, zone:<zone>, router, internet, carpark or gate',
});

export const PACKETS = ['email', 'chat', 'data', 'money', 'file', 'alert', 'login', 'usb', 'sms', 'call', 'photo', 'qr'] as const;
export const MACHINE_STATES = ['running', 'erratic', 'stopping', 'stopped'] as const;
const Packet = z.enum(PACKETS);

const base = {
  label: z.string().trim().min(1).optional(),
  /** Start together with the previous cue instead of after it. */
  parallel: z.boolean().optional(),
};

export const FxCueSchema = z.discriminatedUnion('type', [
  /** A packet travels along the network from one point to another. */
  z.object({ type: z.literal('flow'), packet: Packet, from: Target, to: Target, ...base }).strict(),
  /** A red pulse propagates hop by hop from `from` through each target in turn. */
  z.object({ type: z.literal('spread'), from: Target, to: z.array(Target).min(1), ...base }).strict(),
  /** A machine changes state; "stopping" is a slow wind-down, not instant. */
  z.object({ type: z.literal('machineState'), target: Target, state: z.enum(MACHINE_STATES), ...base }).strict(),
  /** A warning beacon on an asset (turns well under 3 flashes a second). */
  z.object({ type: z.literal('beacon'), target: Target, on: z.boolean().default(true), ...base }).strict(),
  /** Screens change to a lock symbol, one target after another. */
  z.object({ type: z.literal('screenLock'), target: Target, ...base }).strict(),
  /** A packet bounces off a shield at the boundary before reaching its target. */
  z.object({ type: z.literal('block'), packet: Packet, from: Target, to: Target, ...base }).strict(),
  /** A ring forms round an asset and its network lines disconnect. */
  z.object({ type: z.literal('isolate'), target: Target, ...base }).strict(),
  /** The padlock on an account or service opens (someone else is in) or closes. */
  z.object({ type: z.literal('padlock'), target: Target, state: z.enum(['open', 'closed']), ...base }).strict(),
  /** Something small catches the light (e.g. a USB stick lying in the car park). */
  z.object({ type: z.literal('glint'), target: Target, ...base }).strict(),
  /** A supplier's remote connection: connecting, supervised (steady), left open, or closed. */
  z.object({ type: z.literal('remoteLine'), from: Target, to: Target, state: z.enum(['open', 'supervised', 'closed']), ...base }).strict(),
  /** A person walks from one place to another (e.g. a visitor following staff in through the gate). */
  z.object({ type: z.literal('walk'), from: Target, to: Target, who: z.enum(['visitor', 'staff', 'thief']), ...base }).strict(),
]);

export type FxCue = z.infer<typeof FxCueSchema>;
export const FxList = z.array(FxCueSchema).max(12).optional();

// Your own words about the game: display names and notes, stored in D1 and keyed by game id.
// Shared by the Worker (validation, rows) and the page (export).

import type { Note } from "./types";

export const NAME_MAX = 120;
export const NOTES_MAX = 4000;
const ID_RE = /^[A-Za-z0-9_.-]{3,160}$/;

export interface NoteInput {
  kind?: unknown;
  name?: unknown;
  notes?: unknown;
}

export function validId(id: string): boolean {
  return ID_RE.test(id);
}

/** Trims and checks an incoming edit. Empty strings become null, so a cleared field really clears. */
export function cleanNote(id: string, input: NoteInput): { ok: true; value: Omit<Note, "updated_at"> } | { ok: false; error: string } {
  if (!validId(id)) return { ok: false, error: "That id doesn't look like a game id." };
  const str = (v: unknown, max: number, label: string): string | null | Error => {
    if (v == null) return null;
    if (typeof v !== "string") return new Error(`${label} must be text.`);
    const t = v.trim();
    if (t.length > max) return new Error(`${label} is too long (${t.length} of ${max} characters).`);
    return t || null;
  };
  const name = str(input.name, NAME_MAX, "Name");
  if (name instanceof Error) return { ok: false, error: name.message };
  const notes = str(input.notes, NOTES_MAX, "Notes");
  if (notes instanceof Error) return { ok: false, error: notes.message };
  const kind = typeof input.kind === "string" ? input.kind.slice(0, 40) : "";
  return { ok: true, value: { id, kind, name, notes } };
}

/** The --names file dow4_normalize.py reads: {kind: {id: name}}. */
export function namesFile(notes: Iterable<Note>): Record<string, Record<string, string>> {
  const out: Record<string, Record<string, string>> = {};
  for (const n of notes) {
    if (!n.name) continue;
    (out[n.kind || "other"] ??= {})[n.id] = n.name;
  }
  for (const k of Object.keys(out)) {
    out[k] = Object.fromEntries(Object.entries(out[k]).sort(([a], [b]) => a.localeCompare(b)));
  }
  return out;
}

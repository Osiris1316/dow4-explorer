// Talking to the Worker and loading the game data file.
import type { GameData, Note } from "@dow4/core";

export interface Manifest {
  current: string;
  build: string;
  version?: string;
  extracted_at?: string;
  normalized_at?: string;
  imported_at?: string;
  counts?: Record<string, number>;
}

export class ApiError extends Error {
  constructor(message: string, readonly status: number) {
    super(message);
  }
}

async function json<T>(res: Response): Promise<T> {
  let body: unknown = null;
  try {
    body = await res.json();
  } catch {
    // a sign-in page or an HTML error instead of JSON
  }
  if (!res.ok) {
    const msg = (body as { error?: string } | null)?.error ?? `Request failed (${res.status}).`;
    throw new ApiError(msg, res.status);
  }
  if (body === null) throw new ApiError("Got a page instead of data. Your sign-in may have expired: reload to sign in.", res.status);
  return body as T;
}

export async function loadGameData(): Promise<{ manifest: Manifest; data: GameData }> {
  const manifest = await json<Manifest>(await fetch("/data/manifest.json", { cache: "no-cache" }));
  const data = await json<GameData>(await fetch(`/data/${manifest.current}`));
  return { manifest, data };
}

export async function loadNotes(): Promise<Note[]> {
  const r = await json<{ notes: Note[] }>(await fetch("/api/notes", { cache: "no-store" }));
  return r.notes;
}

export async function saveNote(id: string, body: { kind: string; name: string | null; notes: string | null }): Promise<Note | null> {
  const r = await json<{ note: Note | null }>(
    await fetch(`/api/notes/${encodeURIComponent(id)}`, {
      method: "PUT",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(body),
    }),
  );
  return r.note;
}

export interface HistoryRow {
  seq: number;
  name: string | null;
  notes: string | null;
  changed_at: string;
}

export async function loadHistory(id: string): Promise<HistoryRow[]> {
  const r = await json<{ history: HistoryRow[] }>(await fetch(`/api/notes/${encodeURIComponent(id)}/history`, { cache: "no-store" }));
  return r.history;
}

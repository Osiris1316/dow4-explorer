// The Worker: a small API for your notes, and the page from the built assets.
//
//   GET    /api/health          is the Worker up (no sign-in needed)
//   GET    /api/notes           every name and note you've written
//   PUT    /api/notes/:id       save a name and/or notes for one entity ({kind, name, notes})
//   DELETE /api/notes/:id       forget them
//   GET    /api/notes/export    names in the format dow4_normalize.py --names reads
//   GET    /api/notes/:id/history  earlier versions of one entity's name and notes
//
// Game data is not served from here: it is a static file next to the page (packages/web/public/data).
import { Hono } from "hono";
import { cleanNote, namesFile, validId, type Note } from "@dow4/core";
import { checkAccess, type AuthEnv } from "./auth";

interface Env extends AuthEnv {
  DB: D1Database;
  ASSETS: Fetcher;
}

const app = new Hono<{ Bindings: Env; Variables: { email: string } }>();

app.get("/api/health", (c) => c.json({ ok: true }));

app.use("/api/*", async (c, next) => {
  const auth = await checkAccess(c.req.raw, c.env);
  if (!auth.ok) return c.json({ error: auth.error }, auth.status as 401 | 403 | 503);
  c.set("email", auth.email);
  await next();
});

app.get("/api/notes", async (c) => {
  const { results } = await c.env.DB.prepare("SELECT id, kind, name, notes, updated_at FROM notes ORDER BY id").all<Note>();
  return c.json({ notes: results ?? [] });
});

app.get("/api/notes/export", async (c) => {
  const { results } = await c.env.DB.prepare("SELECT id, kind, name, notes, updated_at FROM notes WHERE name IS NOT NULL").all<Note>();
  const body = JSON.stringify(namesFile(results ?? []), null, 1);
  return new Response(body + "\n", {
    headers: {
      "content-type": "application/json; charset=utf-8",
      "content-disposition": 'attachment; filename="dow4-names.json"',
    },
  });
});

app.get("/api/notes/:id/history", async (c) => {
  const id = c.req.param("id");
  if (!validId(id)) return c.json({ error: "That id doesn't look like a game id." }, 400);
  const { results } = await c.env.DB.prepare(
    "SELECT seq, name, notes, changed_at FROM note_history WHERE id = ? ORDER BY seq DESC LIMIT 50",
  ).bind(id).all();
  return c.json({ history: results ?? [] });
});

app.put("/api/notes/:id", async (c) => {
  const id = c.req.param("id");
  let body: unknown;
  try {
    body = await c.req.json();
  } catch {
    return c.json({ error: "Expected JSON." }, 400);
  }
  const checked = cleanNote(id, (body ?? {}) as Record<string, unknown>);
  if (!checked.ok) return c.json({ error: checked.error }, 400);
  const { kind, name, notes } = checked.value;
  const now = new Date().toISOString();
  if (name === null && notes === null) {
    await c.env.DB.batch([
      c.env.DB.prepare("DELETE FROM notes WHERE id = ?").bind(id),
      c.env.DB.prepare("INSERT INTO note_history (id, name, notes, changed_at) VALUES (?, NULL, NULL, ?)").bind(id, now),
    ]);
    return c.json({ note: null });
  }
  await c.env.DB.batch([
    c.env.DB.prepare(
      `INSERT INTO notes (id, kind, name, notes, updated_at) VALUES (?, ?, ?, ?, ?)
       ON CONFLICT (id) DO UPDATE SET kind = excluded.kind, name = excluded.name, notes = excluded.notes,
       updated_at = excluded.updated_at`,
    ).bind(id, kind, name, notes, now),
    c.env.DB.prepare("INSERT INTO note_history (id, name, notes, changed_at) VALUES (?, ?, ?, ?)").bind(id, name, notes, now),
  ]);
  const note: Note = { id, kind, name, notes, updated_at: now };
  return c.json({ note });
});

app.delete("/api/notes/:id", async (c) => {
  const id = c.req.param("id");
  if (!validId(id)) return c.json({ error: "That id doesn't look like a game id." }, 400);
  const now = new Date().toISOString();
  await c.env.DB.batch([
    c.env.DB.prepare("DELETE FROM notes WHERE id = ?").bind(id),
    c.env.DB.prepare("INSERT INTO note_history (id, name, notes, changed_at) VALUES (?, NULL, NULL, ?)").bind(id, now),
  ]);
  return c.json({ note: null });
});

app.all("/api/*", (c) => c.json({ error: "Not found." }, 404));

// Everything else is the page. Assets are normally served before the Worker runs; this is the fallback.
app.all("*", (c) => c.env.ASSETS.fetch(c.req.raw));

export default app;

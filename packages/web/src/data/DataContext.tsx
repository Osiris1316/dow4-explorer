// Loads the game data file and your notes once, and keeps a Catalog that merges them.
// Saving a name updates the page at once and rolls back if the Worker says no.
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { Catalog, type GameData, type Note } from "@dow4/core";
import { loadGameData, loadNotes, saveNote, type Manifest } from "./api";

type Status = { state: "loading" } | { state: "error"; message: string } | { state: "ready" };

interface DataValue {
  status: Status;
  notesError: string | null;
  manifest: Manifest | null;
  catalog: Catalog | null;
  notes: Map<string, Note>;
  naming: boolean;
  setNaming(on: boolean): void;
  save(id: string, patch: { name?: string | null; notes?: string | null }): Promise<void>;
}

const Ctx = createContext<DataValue | null>(null);

const NAMING_KEY = "dow4.naming";

function readNaming(): boolean {
  try {
    return localStorage.getItem(NAMING_KEY) === "1";
  } catch {
    return false;
  }
}

export function DataProvider({ children }: { children: ReactNode }) {
  const [status, setStatus] = useState<Status>({ state: "loading" });
  const [manifest, setManifest] = useState<Manifest | null>(null);
  const [data, setData] = useState<GameData | null>(null);
  const [notes, setNotes] = useState<Map<string, Note>>(new Map());
  const [notesError, setNotesError] = useState<string | null>(null);
  const [naming, setNamingState] = useState<boolean>(readNaming);

  useEffect(() => {
    let alive = true;
    loadGameData()
      .then(({ manifest, data }) => {
        if (!alive) return;
        setManifest(manifest);
        setData(data);
        setStatus({ state: "ready" });
      })
      .catch((e: Error) => alive && setStatus({ state: "error", message: e.message }));
    loadNotes()
      .then((list) => alive && setNotes(new Map(list.map((n) => [n.id, n]))))
      .catch((e: Error) => alive && setNotesError(e.message));
    return () => {
      alive = false;
    };
  }, []);

  const catalog = useMemo(() => (data ? new Catalog(data, notes.values()) : null), [data, notes]);

  const setNaming = useCallback((on: boolean) => {
    setNamingState(on);
    try {
      localStorage.setItem(NAMING_KEY, on ? "1" : "0");
    } catch {
      // private browsing: the toggle just won't be remembered
    }
  }, []);

  const save = useCallback(
    async (id: string, patch: { name?: string | null; notes?: string | null }) => {
      const before = notes.get(id);
      const kind = catalog?.kindOf(id) ?? before?.kind ?? "";
      const next = {
        kind,
        name: patch.name !== undefined ? patch.name : (before?.name ?? null),
        notes: patch.notes !== undefined ? patch.notes : (before?.notes ?? null),
      };
      const optimistic = new Map(notes);
      optimistic.set(id, { id, ...next, updated_at: new Date().toISOString() });
      setNotes(optimistic);
      try {
        const saved = await saveNote(id, next);
        setNotes((cur) => {
          const m = new Map(cur);
          if (saved) m.set(id, saved);
          else m.delete(id);
          return m;
        });
        setNotesError(null);
      } catch (e) {
        setNotes((cur) => {
          const m = new Map(cur);
          if (before) m.set(id, before);
          else m.delete(id);
          return m;
        });
        throw e;
      }
    },
    [notes, catalog],
  );

  const value: DataValue = { status, notesError, manifest, catalog, notes, naming, setNaming, save };
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useData(): DataValue {
  const v = useContext(Ctx);
  if (!v) throw new Error("useData outside DataProvider");
  return v;
}

/** For pages that only render once the data is in. */
export function useCatalog(): Catalog {
  const { catalog } = useData();
  if (!catalog) throw new Error("Catalog not ready");
  return catalog;
}

import { useEffect, useRef, useState } from "react";
import { useCatalog, useData } from "../data/DataContext";
import s from "./NameField.module.css";

/**
 * A name you can change in place. Enter or leaving the box saves, Escape cancels, an empty box
 * clears your name so the editor label shows again.
 */
export function NameField({ id, autoFocus, compact }: { id: string; autoFocus?: boolean; compact?: boolean }) {
  const { save, notes } = useData();
  const cat = useCatalog();
  const current = notes.get(id)?.name ?? "";
  const [value, setValue] = useState(current);
  const [state, setState] = useState<"idle" | "saving" | "saved" | "error">("idle");
  const [error, setError] = useState("");
  const timer = useRef<number | undefined>(undefined);

  useEffect(() => setValue(current), [current]);
  useEffect(() => () => window.clearTimeout(timer.current), []);

  const commit = async () => {
    const next = value.trim();
    if (next === current) return;
    setState("saving");
    try {
      await save(id, { name: next || null });
      setState("saved");
      timer.current = window.setTimeout(() => setState("idle"), 1500);
    } catch (e) {
      setState("error");
      setError((e as Error).message);
    }
  };

  const e = cat.get(id);
  const placeholder = e?.name || e?.label || cat.displayName(id);

  return (
    <span className={`${s.wrap} ${compact ? s.compact : ""}`}>
      <input
        className={s.input}
        value={value}
        placeholder={placeholder}
        autoFocus={autoFocus}
        aria-label={`Name for ${id}`}
        onChange={(ev) => {
          setValue(ev.target.value);
          if (state !== "saving") setState("idle");
        }}
        onBlur={commit}
        onKeyDown={(ev) => {
          if (ev.key === "Enter") (ev.target as HTMLInputElement).blur();
          if (ev.key === "Escape") {
            setValue(current);
            setState("idle");
          }
        }}
      />
      <span className={s.state} aria-live="polite">
        {state === "saving" && "Saving…"}
        {state === "saved" && "Saved"}
        {state === "error" && <span className={s.err} title={error}>Not saved</span>}
      </span>
    </span>
  );
}

/** Free-text notes for an entity, saved when you leave the box. */
export function NotesField({ id }: { id: string }) {
  const { save, notes } = useData();
  const current = notes.get(id)?.notes ?? "";
  const [value, setValue] = useState(current);
  const [state, setState] = useState<"idle" | "saving" | "saved" | "error">("idle");
  const [error, setError] = useState("");
  useEffect(() => setValue(current), [current]);

  const commit = async () => {
    if (value.trim() === current) return;
    setState("saving");
    try {
      await save(id, { notes: value.trim() || null });
      setState("saved");
    } catch (e) {
      setState("error");
      setError((e as Error).message);
    }
  };

  return (
    <div className={s.notes}>
      <textarea
        value={value}
        rows={3}
        placeholder="What this does, what it's called in game, when you'd use it…"
        onChange={(ev) => {
          setValue(ev.target.value);
          setState("idle");
        }}
        onBlur={commit}
      />
      <span className={s.state}>
        {state === "saving" && "Saving…"}
        {state === "saved" && "Saved"}
        {state === "error" && <span className={s.err}>Not saved: {error}</span>}
      </span>
    </div>
  );
}

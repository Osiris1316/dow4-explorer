import { useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { NAMEABLE_KINDS, type Kind } from "@dow4/core";
import { useCatalog, useData } from "../../data/DataContext";
import { NameField } from "../../components/NameField";
import { FactionDot } from "../../components/bits";
import { Ref } from "../../components/Ref";
import s from "./Names.module.css";

const KIND_PLURAL: Partial<Record<Kind, string>> = {
  building: "Buildings", unit: "Units", research: "Research", upgrade: "Upgrades", ability: "Abilities",
  stratagem: "Stratagems", weapon: "Weapons",
};

type Show = "unnamed" | "named" | "all";

/**
 * The admin page for names: pick a kind and faction, type the in-game name next to each internal id.
 * Filters live in the address, so a filtered view can be bookmarked or reopened on the phone.
 */
export function NamesPage() {
  const cat = useCatalog();
  const { notes } = useData();
  const [params, setParams] = useSearchParams();
  const kind = (params.get("kind") as Kind) || "building";
  const faction = params.get("faction") || "all";
  const show = (params.get("show") as Show) || "all";
  const [text, setText] = useState("");
  // rows stay put while you type a name, instead of jumping out of an "unnamed" filter mid-edit
  const [frozen, setFrozen] = useState<string[] | null>(null);

  const set = (k: string, v: string) => {
    const p = new URLSearchParams(params);
    p.set(k, v);
    setParams(p, { replace: true });
    setFrozen(null);
  };

  const rows = useMemo(() => {
    const q = text.trim().toLowerCase();
    return cat
      .all(kind)
      .filter((e) => faction === "all" || e.faction === faction)
      .filter((e) => {
        if (show === "all") return true;
        const named = cat.isNamed(e.id);
        return show === "named" ? named : !named;
      })
      .filter((e) => !q || `${e.id} ${e.label ?? ""} ${cat.displayName(e.id)}`.toLowerCase().includes(q))
      .sort((a, b) => (a.faction ?? "").localeCompare(b.faction ?? "") || a.id.localeCompare(b.id))
      .map((e) => e.id);
    // notes are deliberately left out so a save doesn't reshuffle the list under your cursor
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cat.data, kind, faction, show, text]);

  const list = frozen ?? rows;
  const total = cat.all(kind).filter((e) => faction === "all" || e.faction === faction);
  const named = total.filter((e) => cat.isNamed(e.id)).length;

  return (
    <div>
      <header className={s.head}>
        <div>
          <h1>Names</h1>
          <p className="muted">
            Type what the game calls each thing. Names save as you leave the box and stay across patches, because they're
            keyed by the internal id.
          </p>
        </div>
        <a className={s.export} href="/api/notes/export" download>
          Export names for the normalizer
        </a>
      </header>

      <div className={s.filters}>
        <div className={s.kinds} role="tablist">
          {NAMEABLE_KINDS.map((k) => (
            <button key={k} className={k === kind ? s.on : ""} onClick={() => set("kind", k)} role="tab" aria-selected={k === kind}>
              {KIND_PLURAL[k] ?? k}
              <span className={s.n}>{cat.all(k).length}</span>
            </button>
          ))}
        </div>
        <select value={faction} onChange={(e) => set("faction", e.target.value)} aria-label="Faction">
          <option value="all">All factions</option>
          {cat.factions().map((f) => (
            <option key={f.key} value={f.key}>
              {f.name}
            </option>
          ))}
          <option value="com">Common</option>
        </select>
        <select value={show} onChange={(e) => set("show", e.target.value)} aria-label="Show">
          <option value="all">Named and unnamed</option>
          <option value="unnamed">Not named yet</option>
          <option value="named">Named</option>
        </select>
        <input value={text} onChange={(e) => setText(e.target.value)} placeholder="Filter by id or label" aria-label="Filter" />
      </div>

      <div className={s.progress}>
        <div className={s.bar}>
          <span style={{ width: `${total.length ? (100 * named) / total.length : 0}%` }} />
        </div>
        <span className="muted num">
          {named} of {total.length} named
        </span>
      </div>

      <div className={s.table} onFocus={() => setFrozen((f) => f ?? rows)}>
        <div className={`${s.row} ${s.th}`}>
          <span />
          <span>Internal id</span>
          <span>Editor label</span>
          <span>Your name</span>
          <span>Notes</span>
        </div>
        {list.map((id) => {
          const e = cat.get(id)!;
          const note = notes.get(id)?.notes;
          return (
            <div key={id} className={s.row}>
              <FactionDot faction={e.faction} />
              <span className={s.idcell}>
                <Ref id={id}>
                  <span className="id">{id}</span>
                </Ref>
              </span>
              <span className={s.label}>{e.label ?? cat.displayName(id)}</span>
              <NameField id={id} compact />
              <span className={s.note} title={note ?? ""}>
                {note ? note.slice(0, 60) : ""}
              </span>
            </div>
          );
        })}
        {list.length === 0 && <p className="muted">Nothing matches.</p>}
      </div>
    </div>
  );
}

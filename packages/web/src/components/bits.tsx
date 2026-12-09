import type { ReactNode } from "react";
import { costText, seconds, type Cost } from "@dow4/core";
import { useCatalog, useData } from "../data/DataContext";
import { NameField } from "./NameField";
import { Ref } from "./Ref";
import s from "./bits.module.css";

export function CostText({ cost }: { cost: Cost | undefined }) {
  const text = costText(cost);
  return <span className={text === "Free" ? "muted" : "num"}>{text}</span>;
}

export function Time({ s: sec }: { s: number | undefined | null }) {
  if (sec == null) return null;
  return <span className="num">{seconds(sec)}</span>;
}

export function Section({ title, count, children, aside }: { title: string; count?: number; children: ReactNode; aside?: ReactNode }) {
  return (
    <section className={s.section}>
      <header className={s.sectionHead}>
        <h2>
          {title}
          {count != null && <span className={s.count}>{count}</span>}
        </h2>
        {aside}
      </header>
      {children}
    </section>
  );
}

export function Stats({ items }: { items: [string, ReactNode][] }) {
  const shown = items.filter(([, v]) => v !== undefined && v !== null && v !== "");
  if (!shown.length) return null;
  return (
    <dl className={s.stats}>
      {shown.map(([k, v]) => (
        <div key={k}>
          <dt>{k}</dt>
          <dd className="num">{v}</dd>
        </div>
      ))}
    </dl>
  );
}

/** A name in a list: a link normally, a rename box in naming mode, with the id underneath. */
export function EntityCell({ id, showId = true }: { id: string; showId?: boolean }) {
  const { naming } = useData();
  return (
    <div className={s.cell}>
      {naming ? <NameField id={id} compact /> : <Ref id={id} />}
      {showId && <div className="id">{id}</div>}
    </div>
  );
}

export function FactionDot({ faction }: { faction: string | null | undefined }) {
  const cat = useCatalog();
  return <span className="dot" data-faction={faction ?? "com"} title={cat.factionName(faction)} />;
}

export function RawJson({ value }: { value: unknown }) {
  return (
    <details className={s.raw}>
      <summary>Raw data</summary>
      <pre>{JSON.stringify(value, null, 1)}</pre>
    </details>
  );
}

import { Link } from "react-router-dom";
import type { ActionText, Condition, Line } from "@dow4/core";
import { actionText, conditionLines } from "@dow4/core";
import { useCatalog } from "../data/DataContext";
import { paths } from "../app/paths";

/** A link to another entity, showing its current display name. Dotted underline: not named by you yet. */
export function Ref({ id, children }: { id: string; children?: React.ReactNode }) {
  const cat = useCatalog();
  const e = cat.get(id);
  if (!e) return <span className="id" title="Not in the multiplayer data">{id}</span>;
  return (
    <Link to={paths.entity(id)} className={`ref${cat.isNamed(id) ? "" : " unnamed"}`} title={id}>
      {children ?? cat.displayName(id)}
    </Link>
  );
}

export function LineView({ line }: { line: Line }) {
  return (
    <>
      {line.map((seg, i) => (typeof seg === "string" ? <span key={i}>{seg}</span> : <Ref key={i} id={seg.ref} />))}
    </>
  );
}

export function Conditions({ list, empty = "None" }: { list: Condition[] | undefined; empty?: string }) {
  const cat = useCatalog();
  const look = { has: (id: string) => Boolean(cat.get(id)) };
  if (!list?.length) return <span className="muted">{empty}</span>;
  return (
    <ul className="lines">
      {conditionLines(list, look).map((line, i) => (
        <li key={i}>
          <LineView line={line} />
        </li>
      ))}
    </ul>
  );
}

function ActionItem({ t }: { t: ActionText }) {
  return (
    <li>
      <LineView line={t.line} />
      {t.children?.map((ch, i) => (
        <div key={i} className="sub">
          <span className="muted">{ch.label}: </span>
          <ul className="lines">
            {ch.items.map((x, j) => (
              <ActionItem key={j} t={x} />
            ))}
          </ul>
        </div>
      ))}
    </li>
  );
}

export function Effects({ list, empty = "None" }: { list: Parameters<typeof actionText>[0][] | undefined; empty?: string }) {
  const cat = useCatalog();
  const look = { has: (id: string) => Boolean(cat.get(id)) };
  if (!list?.length) return <span className="muted">{empty}</span>;
  return (
    <ul className="lines">
      {list.map((a, i) => (
        <ActionItem key={i} t={actionText(a, look)} />
      ))}
    </ul>
  );
}

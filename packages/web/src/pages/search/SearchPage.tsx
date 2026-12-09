import { useSearchParams } from "react-router-dom";
import type { Kind } from "@dow4/core";
import { useCatalog } from "../../data/DataContext";
import { EntityCell, FactionDot } from "../../components/bits";
import s from "../names/Names.module.css";

export function SearchPage() {
  const [params] = useSearchParams();
  const q = params.get("q") ?? "";
  const cat = useCatalog();
  const hits = cat.search(q, 120);
  return (
    <div>
      <h1>Search</h1>
      <p className="muted">
        {q ? `${hits.length}${hits.length === 120 ? "+" : ""} results for “${q}” across names, internal ids, labels and your notes.` : "Type in the search box above."}
      </p>
      <div className={s.table}>
        {hits.map((e) => (
          <div key={e.id} className={s.row} style={{ gridTemplateColumns: "16px 110px 1fr" }}>
            <FactionDot faction={e.faction} />
            <span className="pill">{e.kind as Kind}</span>
            <EntityCell id={e.id} />
          </div>
        ))}
      </div>
    </div>
  );
}

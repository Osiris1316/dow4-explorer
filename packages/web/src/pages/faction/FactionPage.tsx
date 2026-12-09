import { NavLink, useParams } from "react-router-dom";
import type { FactionKey } from "@dow4/core";
import { useCatalog } from "../../data/DataContext";
import { FACTION_TABS, paths, type FactionTab } from "../../app/paths";
import { NotFound } from "../NotFound";
import { BuildingsTab } from "./BuildingsTab";
import { UnitsTab, ResearchTab, StratagemsTab } from "./ListTabs";
import s from "./Faction.module.css";

const TAB_LABEL: Record<FactionTab, string> = {
  buildings: "Buildings",
  units: "Units",
  research: "Research",
  stratagems: "Stratagems",
};

export function FactionPage() {
  const { faction = "", tab = "buildings" } = useParams();
  const cat = useCatalog();
  const f = cat.factions().find((x) => x.key === faction);
  if (!f || !(FACTION_TABS as readonly string[]).includes(tab)) return <NotFound />;
  const key = f.key as FactionKey;

  return (
    <div data-faction={key} className={s.page}>
      <header className={s.head}>
        <h1>
          <span className="dot" /> {f.name}
        </h1>
        <nav className={s.tabs}>
          {FACTION_TABS.map((t) => (
            <NavLink key={t} to={paths.faction(key, t)} end className={({ isActive }) => (isActive ? s.on : "")}>
              {TAB_LABEL[t]}
            </NavLink>
          ))}
        </nav>
      </header>
      {tab === "buildings" && <BuildingsTab faction={key} />}
      {tab === "units" && <UnitsTab faction={key} />}
      {tab === "research" && <ResearchTab faction={key} />}
      {tab === "stratagems" && <StratagemsTab faction={key} />}
    </div>
  );
}

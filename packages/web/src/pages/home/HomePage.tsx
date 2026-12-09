import { Link } from "react-router-dom";
import { useCatalog, useData } from "../../data/DataContext";
import { paths } from "../../app/paths";
import s from "./HomePage.module.css";

export function HomePage() {
  const cat = useCatalog();
  const { manifest } = useData();
  const progress = cat.namingProgress(["building", "unit", "research", "stratagem"]);

  return (
    <div>
      <h1>What's in Dawn of War IV multiplayer</h1>
      <p className={`muted ${s.lead}`}>
        Read straight from your own install, build {manifest?.build}. Names are the developers' internal labels until you
        give them the ones you see in game: switch on Naming mode, or use the Names page.
      </p>

      <div className={s.grid}>
        {cat.factions().map((f) => {
          const menu = cat.buildMenu(f.key);
          const units = cat.units(f.key);
          const research = cat.research(f.key);
          const strats = cat.stratagems(f.key);
          const ids = [
            ...menu.flatMap((m) => m.tiers.map((t) => t.id)),
            ...units.buildable.map((u) => u.id),
            ...units.heroes.map((u) => u.id),
            ...research.map((r) => r.id),
            ...strats.map((x) => x.id),
          ];
          const named = ids.filter((id) => cat.isNamed(id)).length;
          return (
            <Link key={f.key} to={paths.faction(f.key)} className={s.card} data-faction={f.key}>
              <h2>
                <span className="dot" /> {f.name}
              </h2>
              <dl>
                <div>
                  <dt>On the build menu</dt>
                  <dd>{menu.length}</dd>
                </div>
                <div>
                  <dt>Units you can build</dt>
                  <dd>{units.buildable.length}</dd>
                </div>
                <div>
                  <dt>Heroes</dt>
                  <dd>{units.heroes.length}</dd>
                </div>
                <div>
                  <dt>Research</dt>
                  <dd>{research.length}</dd>
                </div>
                <div>
                  <dt>Stratagems</dt>
                  <dd>{strats.length}</dd>
                </div>
              </dl>
              <div className={s.bar} title={`${named} of ${ids.length} named`}>
                <span style={{ width: `${ids.length ? (100 * named) / ids.length : 0}%` }} />
              </div>
              <div className={s.barLabel}>
                {named} of {ids.length} named
              </div>
            </Link>
          );
        })}
      </div>

      <p className={s.foot}>
        Overall: {progress.named} of {progress.total} buildings, units, research and stratagems named.{" "}
        <Link to={paths.names()}>Go to Names</Link>
      </p>
    </div>
  );
}

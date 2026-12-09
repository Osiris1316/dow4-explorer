import type { FactionKey, Model, Unit, Vehicle } from "@dow4/core";
import { useCatalog } from "../../data/DataContext";
import { Conditions, Effects, Ref } from "../../components/Ref";
import { CostText, EntityCell, Section, Time } from "../../components/bits";
import s from "./Faction.module.css";

function squadSummary(u: Unit, get: <T>(id: string) => T | undefined) {
  let models = 0;
  let hp = 0;
  for (const m of u.squad) {
    const e = get<Model | Vehicle>(m.model ?? m.vehicle ?? "");
    models += m.count;
    hp += (e?.health ?? 0) * m.count;
  }
  return { models, hp };
}

function UnitTable({ units }: { units: Unit[] }) {
  const cat = useCatalog();
  const get = <T,>(id: string) => cat.get(id) as T | undefined;
  return (
    <div className={s.tableWrap}>
      <table className={`${s.table} ${s.fixed}`}>
        <colgroup>
          <col style={{ width: "27%" }} />
          <col style={{ width: "31%" }} />
          <col style={{ width: "8%" }} />
          <col style={{ width: "9%" }} />
          <col style={{ width: "8%" }} />
          <col style={{ width: "7%" }} />
          <col style={{ width: "10%" }} />
        </colgroup>
        <thead>
          <tr>
            <th>Unit</th>
            <th>Built at</th>
            <th className={s.r}>Models</th>
            <th className={s.r}>Total HP</th>
            <th className={s.r}>Armour</th>
            <th className={s.r}>Supply</th>
            <th>Upkeep</th>
          </tr>
        </thead>
        <tbody>
          {units.map((u) => {
            const q = squadSummary(u, get);
            return (
              <tr key={u.id}>
                <td>
                  <EntityCell id={u.id} />
                </td>
                <td>
                  {(u.produced_by ?? []).slice(0, 1).map((p) => (
                    <div key={p.building}>
                      <Ref id={p.building} />
                      <div className="muted num">
                        <CostText cost={p.cost} />
                        {p.time ? <>, <Time s={p.time} /></> : null}
                      </div>
                    </div>
                  ))}
                  {u.converted_from?.slice(0, 1).map((c) => (
                    <div key={c.via} className="muted">
                      from <Ref id={c.unit} /> via <Ref id={c.via} />
                    </div>
                  ))}
                </td>
                <td className={`${s.r} num`}>{q.models || ""}</td>
                <td className={`${s.r} num`}>{q.hp ? q.hp.toLocaleString() : ""}</td>
                <td className={`${s.r} num`}>{u.armor ?? ""}</td>
                <td className={`${s.r} num`}>{u.population ?? ""}</td>
                <td>
                  <CostText cost={u.upkeep} />
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

export function UnitsTab({ faction }: { faction: FactionKey }) {
  const cat = useCatalog();
  const g = cat.units(faction);
  return (
    <>
      <Section title="Units you build" count={g.buildable.length}>
        <UnitTable units={g.buildable} />
      </Section>
      <Section title="Heroes" count={g.heroes.length}>
        <UnitTable units={g.heroes} />
      </Section>
      <Section title="Wargear variants" count={g.variants.length}>
        <p className="muted">The same squad after a weapon upgrade: the game swaps the whole unit for one of these.</p>
        <UnitTable units={g.variants} />
      </Section>
      {g.other.length > 0 && (
        <Section title="Spawned by abilities, stratagems or structures" count={g.other.length}>
          <UnitTable units={g.other} />
        </Section>
      )}
    </>
  );
}

/** Research with no direct effect works by unlocking things that check for it. */
export function RequiredBy({ id }: { id: string }) {
  const cat = useCatalog();
  const list = cat.requiredBy(id);
  if (!list.length) return <span className="muted">No effect found in the data</span>;
  return (
    <div>
      <span className="muted">Unlocks or changes: </span>
      {list.map((x, i) => (
        <span key={x}>
          {i > 0 && ", "}
          <Ref id={x} />
        </span>
      ))}
    </div>
  );
}

export function ResearchTab({ faction }: { faction: FactionKey }) {
  const cat = useCatalog();
  const list = cat.research(faction);
  return (
    <Section title="Research" count={list.length}>
      <div className={s.tableWrap}>
        <table className={s.table}>
          <thead>
            <tr>
              <th>Research</th>
              <th>At</th>
              <th className={s.r}>Time</th>
              <th>Needs</th>
              <th>Does</th>
            </tr>
          </thead>
          <tbody>
            {list.map((r) => (
              <tr key={r.id}>
                <td>
                  <EntityCell id={r.id} />
                </td>
                <td>
                  {(r.offered_by ?? []).map((b) => (
                    <div key={b}>
                      <Ref id={b} />
                    </div>
                  ))}
                  {!r.offered_by?.length && r.reached_from && (
                    <span className="muted">
                      via <Ref id={r.reached_from} />
                    </span>
                  )}
                </td>
                <td className={`${s.r} num`}>
                  <Time s={r.time} />
                  {Object.keys(r.cost).length ? (
                    <div className="muted">
                      <CostText cost={r.cost} />
                    </div>
                  ) : null}
                </td>
                <td className={s.small}>
                  {r.depends_on && (
                    <div>
                      after <Ref id={r.depends_on} />
                    </div>
                  )}
                  <Conditions list={r.conditions} empty={r.depends_on ? "" : "Nothing"} />
                </td>
                <td className={s.small}>
                  {r.effects.length ? (
                    <Effects list={r.effects} />
                  ) : (
                    <RequiredBy id={r.id} />
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Section>
  );
}

export function StratagemsTab({ faction }: { faction: FactionKey }) {
  const cat = useCatalog();
  const list = cat.stratagems(faction);
  return (
    <Section title="Stratagems" count={list.length}>
      <div className={s.tableWrap}>
        <table className={s.table}>
          <thead>
            <tr>
              <th>Stratagem</th>
              <th className={s.r}>Command points</th>
              <th className={s.r}>Cooldown</th>
              <th className={s.r}>Radius</th>
              <th>Needs</th>
              <th>First step does</th>
            </tr>
          </thead>
          <tbody>
            {list.map((x) => (
              <tr key={x.id}>
                <td>
                  <EntityCell id={x.id} />
                </td>
                <td className={`${s.r} num`}>{x.command_points ?? ""}</td>
                <td className={`${s.r} num`}>
                  <Time s={x.cooldown} />
                </td>
                <td className={`${s.r} num`}>{x.area_radius || ""}</td>
                <td className={s.small}>
                  <Conditions list={x.conditions} empty="Nothing" />
                </td>
                <td className={s.small}>
                  <Effects list={x.steps[0]?.actions} />
                  {x.steps.length > 1 && <div className="muted">{x.steps.length} steps in all</div>}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Section>
  );
}

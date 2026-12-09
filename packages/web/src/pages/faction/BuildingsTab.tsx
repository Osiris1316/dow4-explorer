import type { Building, Construction, FactionKey, Research, Unit, Upgrade } from "@dow4/core";
import { splitPreview } from "@dow4/core";
import { useCatalog } from "../../data/DataContext";
import { Conditions, Ref } from "../../components/Ref";
import { CostText, EntityCell, Section, Time } from "../../components/bits";
import s from "./Faction.module.css";

/** What a family of tiers offers, each item tagged with the first tier that has it. */
function offers(tiers: Building[]) {
  const units = new Map<string, { tier: number; cost: Building["builds"][number]["cost"]; time?: number; gated: boolean }>();
  const research = new Map<string, { tier: number; gated: boolean }>();
  const upgrades = new Map<string, { tier: number; slot: string }>();
  const tierIds = new Set(tiers.map((t) => t.id));
  // upgrades that turn one tier into another show as the tier chain, not as upgrades
  const tierSteps = new Set(tiers.flatMap((t) => (t.upgrades_to ?? []).filter((u) => tierIds.has(u.building)).map((u) => u.via)));
  // an option shown as a locked preview on one tier counts from the tier where it can be used
  const usable = <T extends { conditions?: Building["builds"][number]["conditions"] }>(o: T) => splitPreview(o.conditions).preview.length === 0;
  for (const pass of [true, false]) {
    tiers.forEach((t, i) => {
      for (const b of t.builds) {
        if (units.has(b.unit) || usable(b) !== pass) continue;
        units.set(b.unit, { tier: i + 1, cost: b.cost, time: b.time, gated: splitPreview(b.conditions).rest.length > 0 });
      }
      for (const r of t.research) {
        if (research.has(r.research) || usable(r) !== pass) continue;
        research.set(r.research, { tier: i + 1, gated: splitPreview(r.conditions).rest.length > 0 });
      }
    });
  }
  tiers.forEach((t, i) => {
    for (const slot of t.upgrade_slots) {
      for (const o of slot.options) {
        if (!tierSteps.has(o.upgrade) && !upgrades.has(o.upgrade)) upgrades.set(o.upgrade, { tier: i + 1, slot: slot.slot });
      }
    }
  });
  return { units, research, upgrades };
}

function TierChain({ tiers }: { tiers: Building[] }) {
  const cat = useCatalog();
  if (tiers.length < 2) return null;
  return (
    <ol className={s.tiers}>
      {tiers.map((t, i) => {
        const step = i > 0 ? tiers[i - 1].upgrades_to?.find((u) => u.building === t.id) : undefined;
        const up = step ? cat.get<Upgrade>(step.via) : undefined;
        return (
          <li key={t.id}>
            <span className={s.tierNo}>T{i + 1}</span> <Ref id={t.id} />
            <span className="muted num"> · {t.health?.toLocaleString()} HP</span>
            {up && (
              <span className="muted">
                {" "}
                · via <Ref id={up.id} /> (<CostText cost={up.cost} />
                {up.time ? <>, <Time s={up.time} /></> : null})
              </span>
            )}
          </li>
        );
      })}
    </ol>
  );
}

function BuildingCard({ construction, tiers }: { construction?: Construction; tiers: Building[] }) {
  const cat = useCatalog();
  const base = tiers[0];
  const { units, research, upgrades } = offers(tiers);
  const tag = base.tags.find((t) => t.startsWith("TypeStructure_"))?.replace("TypeStructure_", "");
  const top = tiers[tiers.length - 1];
  return (
    <article className={s.card}>
      <header className={s.cardHead}>
        <EntityCell id={base.id} />
        <div className={s.cardMeta}>
          {construction ? <CostText cost={construction.cost} /> : <span className="muted">Not built from the menu</span>}
          {base.health ? (
            <span className="muted num">
              {base.health.toLocaleString()}
              {top !== base && top.health !== base.health ? `–${top.health?.toLocaleString()}` : ""} HP · armour {base.armor}
              {top !== base && top.armor !== base.armor ? `–${top.armor}` : ""}
            </span>
          ) : (
            <span className="muted">No health value</span>
          )}
          {tag && <span className="pill">{tag}</span>}
        </div>
      </header>

      {construction?.conditions.length ? (
        <div className={s.block}>
          <h3>Needs</h3>
          <Conditions list={construction.conditions} />
        </div>
      ) : null}

      <TierChain tiers={tiers} />

      {units.size > 0 && (
        <div className={s.block}>
          <h3>Trains</h3>
          <ul className={s.offerList}>
            {[...units].map(([id, u]) => {
              const unit = cat.get<Unit>(id);
              return (
                <li key={id}>
                  <Ref id={id} />
                  {unit?.is_hero && <span className="pill">hero</span>}
                  <span className="muted num">
                    {" "}
                    <CostText cost={u.cost} />
                    {u.time ? <>, <Time s={u.time} /></> : null}
                    {u.tier > 1 ? ` · tier ${u.tier}` : ""}
                    {u.gated ? " · has requirements" : ""}
                  </span>
                </li>
              );
            })}
          </ul>
        </div>
      )}

      {research.size > 0 && (
        <div className={s.block}>
          <h3>Research</h3>
          <ul className={s.offerList}>
            {[...research].map(([id, r]) => {
              const res = cat.get<Research>(id);
              return (
                <li key={id}>
                  <Ref id={id} />
                  <span className="muted num">
                    {" "}
                    <Time s={res?.time} />
                    {res && Object.keys(res.cost).length ? <>, <CostText cost={res.cost} /></> : null}
                    {r.tier > 1 ? ` · tier ${r.tier}` : ""}
                  </span>
                </li>
              );
            })}
          </ul>
        </div>
      )}

      {upgrades.size > 0 && (
        <div className={s.block}>
          <h3>Upgrades</h3>
          <ul className={s.offerList}>
            {[...upgrades].map(([id, u]) => (
              <li key={id}>
                <Ref id={id} /> <span className="pill">{u.slot}</span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </article>
  );
}

export function BuildingsTab({ faction }: { faction: FactionKey }) {
  const cat = useCatalog();
  const menu = cat.buildMenu(faction);
  const others = cat.otherBuildings(faction);
  return (
    <>
      <Section title="Build menu" count={menu.length}>
        <div className={s.cards}>
          {menu.map((m) => (
            <BuildingCard key={m.construction.id} construction={m.construction} tiers={m.tiers} />
          ))}
        </div>
      </Section>
      <Section title="Captured points and other structures" count={others.length}>
        <p className="muted">
          Not on the build menu: points you capture on the map, structures that abilities or upgrades place, and
          variants a building turns into.
        </p>
        <div className={s.cards}>
          {others.map((tiers) => (
            <BuildingCard key={tiers[0].id} tiers={tiers} />
          ))}
        </div>
      </Section>
    </>
  );
}

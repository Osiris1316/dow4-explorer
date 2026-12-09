import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import type {
  Ability, Buff, Building, Construction, Entity, Kind, Model, Research, Stratagem, Unit, Upgrade, Vehicle, Veterancy, Weapon,
} from "@dow4/core";
import { buffLine, fmt, modifierText, words } from "@dow4/core";
import { useCatalog, useData } from "../../data/DataContext";
import { loadHistory, type HistoryRow } from "../../data/api";
import { paths } from "../../app/paths";
import { Conditions, Effects, LineView, Ref } from "../../components/Ref";
import { NameField, NotesField } from "../../components/NameField";
import { CostText, FactionDot, RawJson, Section, Stats, Time } from "../../components/bits";
import { NotFound } from "../NotFound";
import s from "./Entity.module.css";

const KIND_LABEL: Record<Kind, string> = {
  building: "Building", construction: "Build menu entry", unit: "Unit", model: "Model", vehicle: "Vehicle",
  weapon: "Weapon", research: "Research", upgrade: "Upgrade", ability: "Ability", buff: "Buff",
  veterancy: "Veterancy", stratagem: "Stratagem", stratagem_set: "Stratagem set",
};

function RefList({ ids, empty = "None" }: { ids: string[] | undefined; empty?: string }) {
  if (!ids?.length) return <span className="muted">{empty}</span>;
  return (
    <ul className="lines">
      {ids.map((id) => (
        <li key={id}>
          <Ref id={id} />
        </li>
      ))}
    </ul>
  );
}

function Slots({ slots }: { slots: Building["upgrade_slots"] }) {
  if (!slots.length) return null;
  return (
    <Section title="Upgrade slots" count={slots.length}>
      <div className={s.slots}>
        {slots.map((sl, i) => (
          <div key={i} className={s.slot}>
            <h3>{sl.slot}</h3>
            {sl.preinstalled && (
              <div className="muted">
                Comes with <Ref id={sl.preinstalled} />
              </div>
            )}
            <ul className="lines">
              {sl.options.map((o) => (
                <li key={o.upgrade}>
                  <UpgradeLine id={o.upgrade} />
                  {o.conditions?.length ? (
                    <div className={s.req}>
                      Needs: <Conditions list={o.conditions} />
                    </div>
                  ) : null}
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
    </Section>
  );
}

function UpgradeLine({ id }: { id: string }) {
  const cat = useCatalog();
  const u = cat.get<Upgrade>(id);
  return (
    <>
      <Ref id={id} />
      {u && (
        <span className="muted num">
          {" "}
          <CostText cost={u.cost} />
          {u.time ? <>, <Time s={u.time} /></> : null}
        </span>
      )}
    </>
  );
}

function WeaponsList({ weapons }: { weapons: { name?: string; weapon: string }[] }) {
  const cat = useCatalog();
  if (!weapons.length) return <span className="muted">None</span>;
  return (
    <ul className="lines">
      {weapons.map((w, i) => {
        const x = cat.get<Weapon>(w.weapon);
        return (
          <li key={i}>
            <Ref id={w.weapon} />
            {x && (
              <span className="muted num">
                {" "}
                · {fmt(x.damage)} damage{x.damage_is_per_minute ? " per minute" : ""}, AP {fmt(x.armor_penetration)}
                {x.blast_damage ? `, blast ${fmt(x.blast_damage)}` : ""}
                {x.max_range && x.max_range > 0 ? `, range ${fmt(x.max_range)}` : ""}
              </span>
            )}
          </li>
        );
      })}
    </ul>
  );
}

function BuildingView({ e }: { e: Building }) {
  const cat = useCatalog();
  const cons = (e.constructed_via ?? []).map((id) => cat.get<Construction>(id)).filter(Boolean) as Construction[];
  const tiers = cat.tiers(e);
  return (
    <>
      <Stats
        items={[
          ["Health", e.health?.toLocaleString()],
          ["Armour", e.armor],
          ["Vision", e.vision],
          ["Tier", tiers.length > 1 ? `${tiers.findIndex((t) => t.id === e.id) + 1} of ${tiers.length}` : undefined],
          ["Build cost", cons[0] ? <CostText cost={cons[0].cost} /> : undefined],
        ]}
      />
      {e.tags.length > 0 && (
        <p className={s.tags}>
          {e.tags.map((t) => (
            <span key={t} className="pill">
              {t}
            </span>
          ))}
        </p>
      )}
      {cons.map((c) => (
        <Section key={c.id} title="Building it">
          <p>
            From the build menu entry <Ref id={c.id} />, costs <CostText cost={c.cost} />.
          </p>
          <h3 className={s.h3}>Needs</h3>
          <Conditions list={c.conditions} empty="Nothing" />
          {c.placement_effects.length > 0 && (
            <>
              <h3 className={s.h3}>When placed</h3>
              <Effects list={c.placement_effects} />
            </>
          )}
        </Section>
      ))}
      {tiers.length > 1 && (
        <Section title="Tiers" count={tiers.length}>
          <ol className="lines">
            {tiers.map((t, i) => {
              const via = i > 0 ? tiers[i - 1].upgrades_to?.find((u) => u.building === t.id)?.via : undefined;
              return (
                <li key={t.id}>
                  {t.id === e.id ? <strong>{cat.displayName(t.id)}</strong> : <Ref id={t.id} />}
                  <span className="muted num"> · {t.health?.toLocaleString()} HP, armour {t.armor}</span>
                  {via && (
                    <span className="muted">
                      {" "}
                      · via <UpgradeLine id={via} />
                    </span>
                  )}
                </li>
              );
            })}
          </ol>
        </Section>
      )}
      {(e.turned_from?.length || e.turns_into?.length) && (
        <Section title="Captured point">
          {e.turned_from?.map((t) => (
            <p key={t.via}>
              Made from <Ref id={t.building} /> with <UpgradeLine id={t.via} />
            </p>
          ))}
          {e.turns_into?.length ? (
            <>
              <p>Each faction turns this into its own version:</p>
              <ul className="lines">
                {e.turns_into.map((t) => (
                  <li key={t.building}>
                    <FactionDot faction={cat.get(t.building)?.faction} /> <Ref id={t.building} /> with <UpgradeLine id={t.via} />
                  </li>
                ))}
              </ul>
            </>
          ) : null}
        </Section>
      )}
      {e.builds.length > 0 && (
        <Section title="Trains" count={e.builds.length}>
          <ul className="lines">
            {e.builds.map((b) => (
              <li key={b.unit}>
                <Ref id={b.unit} />
                <span className="muted num">
                  {" "}
                  <CostText cost={b.cost} />
                  {b.time ? <>, <Time s={b.time} /></> : null}
                </span>
                {b.conditions?.length ? (
                  <div className={s.req}>
                    Needs: <Conditions list={b.conditions} />
                  </div>
                ) : null}
                {b.on_built?.length ? (
                  <div className={s.req}>
                    When built: <Effects list={b.on_built} />
                  </div>
                ) : null}
              </li>
            ))}
          </ul>
        </Section>
      )}
      {e.research.length > 0 && (
        <Section title="Research here" count={e.research.length}>
          <ul className="lines">
            {e.research.map((r) => (
              <li key={r.research}>
                <Ref id={r.research} />
                {r.conditions?.length ? (
                  <div className={s.req}>
                    Needs: <Conditions list={r.conditions} />
                  </div>
                ) : null}
              </li>
            ))}
          </ul>
        </Section>
      )}
      <Slots slots={e.upgrade_slots} />
      {e.weapons.length > 0 && (
        <Section title="Weapons">
          <WeaponsList weapons={e.weapons} />
        </Section>
      )}
      {e.abilities.length > 0 && (
        <Section title="Abilities" count={e.abilities.length}>
          <RefList ids={e.abilities} />
        </Section>
      )}
    </>
  );
}

function UnitView({ e }: { e: Unit }) {
  const cat = useCatalog();
  return (
    <>
      <Stats
        items={[
          ["Armour", e.armor],
          ["Invulnerable save", e.invulnerable_save || undefined],
          ["Supply", e.population],
          ["Upkeep", <CostText cost={e.upkeep} />],
          ["Ranged range", e.ranged_range],
          ["Melee range", e.melee_range],
          ["Vision", e.vision],
          ["Forced retreat", e.forced_retreat_time != null ? <Time s={e.forced_retreat_time} /> : undefined],
          ["Hero", e.is_hero ? "Yes" : undefined],
        ]}
      />
      <Section title="Where it comes from">
        {e.produced_by?.length ? (
          <ul className="lines">
            {e.produced_by.map((p) => (
              <li key={p.building}>
                <Ref id={p.building} />
                <span className="muted num">
                  {" "}
                  <CostText cost={p.cost} />
                  {p.time ? <>, <Time s={p.time} /></> : null}
                </span>
              </li>
            ))}
          </ul>
        ) : null}
        {e.converted_from?.map((c) => (
          <p key={c.via}>
            <Ref id={c.unit} /> becomes this with <UpgradeLine id={c.via} />
          </p>
        ))}
        {!e.produced_by?.length && !e.converted_from?.length && e.reached_from && (
          <p className="muted">
            Found through <Ref id={e.reached_from} />
          </p>
        )}
      </Section>
      <Section title="Squad">
        <ul className="lines">
          {e.squad.map((m, i) => {
            const id = m.model ?? m.vehicle ?? "";
            const x = cat.get<Model | Vehicle>(id);
            return (
              <li key={i}>
                <span className="num">{m.count} × </span>
                <Ref id={id} />
                {x && <span className="muted num"> · {x.health?.toLocaleString()} HP each</span>}
                {x && x.weapons.length > 0 && (
                  <div className={s.req}>
                    <WeaponsList weapons={x.weapons} />
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      </Section>
      {e.converts_to?.length ? (
        <Section title="Wargear variants" count={e.converts_to.length}>
          <ul className="lines">
            {e.converts_to.map((c) => (
              <li key={c.unit}>
                <Ref id={c.unit} /> with <UpgradeLine id={c.via} />
              </li>
            ))}
          </ul>
        </Section>
      ) : null}
      <Slots slots={e.upgrade_slots} />
      {e.abilities.length > 0 && (
        <Section title="Abilities" count={e.abilities.length}>
          <RefList ids={e.abilities} />
        </Section>
      )}
      {e.builds_structures.length > 0 && (
        <Section title="Can build" count={e.builds_structures.length}>
          <RefList ids={e.builds_structures} />
        </Section>
      )}
      {e.veterancy && (
        <Section title="Veterancy">
          <Ref id={e.veterancy} />
        </Section>
      )}
    </>
  );
}

function ModelView({ e }: { e: Model | Vehicle }) {
  const speed = e.kind === "model" ? Object.entries(e.speed).map(([k, v]) => `${k} ${fmt(v)}`).join(", ") : e.speed;
  return (
    <>
      <Stats
        items={[
          ["Health", e.health?.toLocaleString()],
          ["Armour of Contempt", e.armour_of_contempt || undefined],
          ["Speed", speed || undefined],
        ]}
      />
      <Section title="Weapons">
        <WeaponsList weapons={e.weapons} />
      </Section>
      {Object.keys(e.ui_damage).length > 0 && (
        <Section title="Damage bands shown in game">
          <Stats items={Object.entries(e.ui_damage).map(([k, v]) => [words(k), v])} />
        </Section>
      )}
    </>
  );
}

function WeaponView({ e }: { e: Weapon }) {
  return (
    <>
      <Stats
        items={[
          [e.damage_is_per_minute ? "Damage per minute" : "Damage", fmt(e.damage)],
          ["Armour penetration", e.armor_penetration],
          ["Blast damage", e.blast_damage || undefined],
          ["Blast radius", e.blast_radius || undefined],
          ["Range", e.max_range != null ? (e.max_range < 0 ? "unit's range" : fmt(e.max_range)) : undefined],
          ["Minimum range", e.min_range || undefined],
          ["Cooldown", e.cooldown || undefined],
        ]}
      />
      {e.damage_efficiencies.length > 0 && (
        <p className="muted">
          Damage efficiency by target tag:{" "}
          {e.damage_efficiencies.map((d) => `tag ${d.tag} ×${fmt(d.efficiency)}`).join(", ")}
        </p>
      )}
      <Section title="All weapon fields">
        <Stats items={Object.entries(e.stats).map(([k, v]) => [k, typeof v === "number" ? fmt(v) : String(v)])} />
      </Section>
    </>
  );
}

function ResearchView({ e }: { e: Research }) {
  const cat = useCatalog();
  return (
    <>
      <Stats items={[["Time", <Time s={e.time} />], ["Cost", <CostText cost={e.cost} />]]} />
      <Section title="Does">
        <Effects list={e.effects} />
      </Section>
      <Section title="Needs">
        {e.depends_on && (
          <p>
            After <Ref id={e.depends_on} />
          </p>
        )}
        <Conditions list={e.conditions} empty="Nothing" />
      </Section>
      <Section title="Researched at">
        <RefList ids={e.offered_by} empty="Not offered by a building" />
      </Section>
      <Section title="Unlocks or changes">
        <p className="muted">Things that check for this research before they become available or change.</p>
        <RefList ids={cat.requiredBy(e.id)} empty="Nothing checks for it" />
      </Section>
    </>
  );
}

function UpgradeView({ e }: { e: Upgrade }) {
  return (
    <>
      <Stats
        items={[
          ["Slot", e.slot],
          ["Time", <Time s={e.time} />],
          ["Cost", <CostText cost={e.cost} />],
          ["Removable", e.removable ? "Yes" : undefined],
        ]}
      />
      <Section title="Does">
        <Effects list={e.effects} />
      </Section>
      <Section title="Offered on">
        {e.offered_by?.length ? (
          <ul className="lines">
            {e.offered_by.map((o, i) => (
              <li key={i}>
                <Ref id={o.owner} /> <span className="pill">{o.slot}</span>
              </li>
            ))}
          </ul>
        ) : (
          <span className="muted">Not in an upgrade slot</span>
        )}
      </Section>
    </>
  );
}

function AbilityView({ e }: { e: Ability }) {
  return (
    <>
      <Stats
        items={[
          ["Cooldown", e.cooldown ? <Time s={e.cooldown} /> : undefined],
          ["Range", e.range || undefined],
          ["Duration", e.duration && e.duration > 0 ? <Time s={e.duration} /> : undefined],
          ["Radius", e.radius || undefined],
          ["Charges", e.max_charges || undefined],
        ]}
      />
      <Section title="Can be used when">
        <Conditions list={e.conditions} empty="Always" />
      </Section>
      {Object.entries(e.actions).map(([trigger, acts]) => (
        <Section key={trigger} title={words(trigger).replace(/ actions$/, "")}>
          <Effects list={acts} />
        </Section>
      ))}
    </>
  );
}

function BuffView({ e }: { e: Buff }) {
  return (
    <>
      {e.common && (
        <Section title="Applies to">
          <LineView line={buffLine(e.common)} />
        </Section>
      )}
      <Section title="Changes" count={e.effects.length}>
        <ul className="lines">
          {e.effects.map((b, i) => (
            <li key={i}>
              <LineView line={buffLine(b)} />
            </li>
          ))}
        </ul>
      </Section>
    </>
  );
}

function VeterancyView({ e }: { e: Veterancy }) {
  return (
    <>
      <Section title="Experience per level">
        <p className="num">{e.xp_per_level.map((x) => x.toLocaleString()).join(" · ")}</p>
      </Section>
      <Section title="Bonuses by level">
        <ul className="lines">
          {e.level_buffs.map((b, i) => (
            <li key={i}>
              <strong>{b.buff || words(String(b.stats[0] ?? ""))}</strong>:{" "}
              {b.per_level.map((m) => modifierText(m)).join(" · ")}
            </li>
          ))}
        </ul>
      </Section>
    </>
  );
}

function StratagemView({ e }: { e: Stratagem }) {
  return (
    <>
      <Stats
        items={[
          ["Command points", e.command_points],
          ["Cooldown", <Time s={e.cooldown} />],
          ["Delay", e.delay ? <Time s={e.delay} /> : undefined],
          ["Radius", e.area_radius || undefined],
        ]}
      />
      <Section title="Needs">
        <Conditions list={e.conditions} empty="Nothing" />
      </Section>
      <Section title="Steps" count={e.steps.length}>
        <ol className="lines">
          {e.steps.map((st, i) => (
            <li key={i}>
              {st.delay ? <span className="muted">after {fmt(st.delay)} s: </span> : null}
              <Effects list={st.actions} />
            </li>
          ))}
        </ol>
      </Section>
    </>
  );
}

function ConstructionView({ e }: { e: Construction }) {
  return (
    <>
      <p>
        Builds <Ref id={e.building} /> for <CostText cost={e.cost} />.
      </p>
      <Section title="Needs">
        <Conditions list={e.conditions} empty="Nothing" />
      </Section>
      <Section title="When placed">
        <Effects list={e.placement_effects} />
      </Section>
    </>
  );
}

function KindView({ e }: { e: Entity }) {
  switch (e.kind) {
    case "building": return <BuildingView e={e} />;
    case "unit": return <UnitView e={e} />;
    case "model":
    case "vehicle": return <ModelView e={e} />;
    case "weapon": return <WeaponView e={e} />;
    case "research": return <ResearchView e={e} />;
    case "upgrade": return <UpgradeView e={e} />;
    case "ability": return <AbilityView e={e} />;
    case "buff": return <BuffView e={e} />;
    case "veterancy": return <VeterancyView e={e} />;
    case "stratagem": return <StratagemView e={e} />;
    case "construction": return <ConstructionView e={e} />;
    case "stratagem_set": return <RefList ids={e.stratagems} />;
  }
}

function Links({ title, groups }: { title: string; groups: Entity["links_in"] }) {
  const kinds = Object.keys(groups) as Kind[];
  if (!kinds.length) return null;
  return (
    <Section title={title} count={kinds.reduce((n, k) => n + (groups[k]?.length ?? 0), 0)}>
      <div className={s.links}>
        {kinds.map((k) => (
          <div key={k}>
            <h3 className={s.h3}>{KIND_LABEL[k]}</h3>
            <RefList ids={groups[k]} />
          </div>
        ))}
      </div>
    </Section>
  );
}

function History({ id }: { id: string }) {
  const [rows, setRows] = useState<HistoryRow[] | null>(null);
  const [open, setOpen] = useState(false);
  useEffect(() => {
    if (open && rows === null) loadHistory(id).then(setRows).catch(() => setRows([]));
  }, [open, id, rows]);
  return (
    <details className={s.history} onToggle={(ev) => setOpen((ev.target as HTMLDetailsElement).open)}>
      <summary>Earlier versions of your name and notes</summary>
      {rows === null ? (
        <p className="muted">Loading…</p>
      ) : rows.length === 0 ? (
        <p className="muted">No changes yet.</p>
      ) : (
        <ul className="lines">
          {rows.map((r) => (
            <li key={r.seq}>
              <span className="muted num">{r.changed_at.slice(0, 16).replace("T", " ")}</span> ·{" "}
              {r.name ?? <em className="muted">no name</em>}
              {r.notes ? <span className="muted"> · {r.notes.slice(0, 80)}</span> : null}
            </li>
          ))}
        </ul>
      )}
    </details>
  );
}

export function EntityPage() {
  const { id = "" } = useParams();
  const cat = useCatalog();
  const { notes } = useData();
  const e = cat.get(id);
  if (!e) return <NotFound what={id} />;
  const label = e.label;
  return (
    <article className={s.page} data-faction={e.faction ?? "com"}>
      <header className={s.head}>
        <div className={s.crumbs}>
          <FactionDot faction={e.faction} />{" "}
          {e.faction && e.faction !== "com" && e.faction !== "imp" ? (
            <Link to={paths.faction(e.faction)}>{cat.factionName(e.faction)}</Link>
          ) : (
            <span>{cat.factionName(e.faction)}</span>
          )}{" "}
          · {KIND_LABEL[e.kind]}
          {e.flags?.length ? <span className="pill">looks like test content</span> : null}
        </div>
        <h1>{cat.displayName(id)}</h1>
        <div className={s.idrow}>
          <span className="id">{id}</span>
          {label && label !== cat.displayName(id) && <span className="muted">editor label: {label}</span>}
          {!notes.get(id)?.name && <span className="pill">no name of yours yet</span>}
        </div>
        <div className={s.rename}>
          <span className="muted">Your name</span> <NameField id={id} />
        </div>
      </header>

      <KindView e={e} />

      <Section title="Your notes">
        <NotesField id={id} />
        <History id={id} />
      </Section>

      <Links title="Used by" groups={e.links_in} />
      <Links title="Refers to" groups={e.links_out} />
      <RawJson value={e} />
    </article>
  );
}

import type {
  Building, Construction, Entity, FactionKey, GameData, Kind, Note, Research, Stratagem, StratagemSet, Unit,
} from "./types";
import { KINDS } from "./types";

export const FACTION_ORDER: FactionKey[] = ["spm", "ork", "nec", "adm"];

/** Kinds worth giving a player-facing name. */
export const NAMEABLE_KINDS: Kind[] = ["building", "unit", "research", "upgrade", "ability", "stratagem", "weapon"];

const PREFIX = /^(bdg|con|unit|md|vehicle|wpn|res|upg|abi|buff|vet|strat)_((spm|ork|nec|adm|imp|com)_)?/;

/** A readable fallback from an id: unit_spm_intercessor_boltrifle_default -> "Intercessor boltrifle". */
export function prettyId(id: string): string {
  const s = id.replace(PREFIX, "").replace(/_(default|s1)$/, "").replace(/[_-]+/g, " ").trim();
  return s ? s[0].toUpperCase() + s.slice(1) : id;
}

export interface MenuEntry {
  construction: Construction;
  building: Building;
  tiers: Building[];
}

export interface UnitGroups {
  buildable: Unit[];
  heroes: Unit[];
  variants: Unit[];
  other: Unit[];
}

export class Catalog {
  readonly data: GameData;
  private kinds = new Map<string, Kind>();
  private notes: Map<string, Note>;
  private weaponNames = new Map<string, string>();

  constructor(data: GameData, notes: Iterable<Note> = []) {
    this.data = data;
    this.notes = new Map([...notes].map((n) => [n.id, n]));
    for (const k of KINDS) {
      for (const id of Object.keys(data.entities[k] ?? {})) this.kinds.set(id, k);
    }
    // weapons have no label of their own; the model or building that carries one names it
    for (const k of ["model", "vehicle", "building"] as const) {
      for (const e of Object.values(this.data.entities[k] ?? {})) {
        for (const w of (e as { weapons?: { name?: string; weapon: string }[] }).weapons ?? []) {
          if (w.name && !this.weaponNames.has(w.weapon)) this.weaponNames.set(w.weapon, w.name);
        }
      }
    }
  }

  withNotes(notes: Iterable<Note>): Catalog {
    return new Catalog(this.data, notes);
  }

  get build(): string {
    return this.data.meta.build;
  }

  kindOf(id: string): Kind | undefined {
    return this.kinds.get(id);
  }

  get<E extends Entity = Entity>(id: string): E | undefined {
    const k = this.kinds.get(id);
    return k ? (this.data.entities[k][id] as unknown as E) : undefined;
  }

  all<K extends Kind>(kind: K): Extract<Entity, { kind: K }>[] {
    return Object.values(this.data.entities[kind] ?? {}) as Extract<Entity, { kind: K }>[];
  }

  note(id: string): Note | undefined {
    return this.notes.get(id);
  }

  /** Your name, then a name from the normalizer's names file, then the editor label, then the id made readable. */
  displayName(id: string): string {
    const n = this.notes.get(id)?.name;
    if (n) return n;
    const e = this.get(id);
    if (e?.name) return e.name;
    if (e?.kind === "weapon" && this.weaponNames.has(id)) return this.weaponNames.get(id)!;
    // a build menu entry is the building it places
    if (e?.kind === "construction" && e.building && e.building !== id) return this.displayName(e.building);
    if (e?.label) return e.label;
    return prettyId(id);
  }

  isNamed(id: string): boolean {
    return Boolean(this.notes.get(id)?.name || this.get(id)?.name);
  }

  factionName(key: string | null | undefined): string {
    if (!key) return "Common";
    return this.data.enums.factions[key]?.name ?? key;
  }

  factions(): { key: FactionKey; name: string }[] {
    return FACTION_ORDER.filter((f) => this.all("construction").some((c) => c.faction === f))
      .map((key) => ({ key, name: this.factionName(key) }));
  }

  /** Tiers of a building family, base first, following the upgrade chain where there is one. */
  tiers(building: Building): Building[] {
    let first = building;
    const seen = new Set<string>([first.id]);
    while (first.upgraded_from?.length) {
      const prev = this.get<Building>(first.upgraded_from[0].building);
      if (!prev || seen.has(prev.id)) break;
      seen.add(prev.id);
      first = prev;
    }
    const out = [first];
    let cur = first;
    while (cur.upgrades_to?.length) {
      const next = this.get<Building>(cur.upgrades_to[0].building);
      if (!next || out.some((b) => b.id === next.id)) break;
      out.push(next);
      cur = next;
    }
    return out;
  }

  buildMenu(faction: FactionKey): MenuEntry[] {
    return this.all("construction")
      .filter((c) => c.faction === faction && !c.hidden)
      .sort((a, b) => (a.display_order ?? 0) - (b.display_order ?? 0) || a.id.localeCompare(b.id))
      .map((construction) => {
        const building = this.get<Building>(construction.building)!;
        return { construction, building, tiers: building ? this.tiers(building) : [] };
      })
      .filter((m) => m.building);
  }

  /** Buildings of a faction that are not on its build menu or a tier of one: captured points, spawned structures. */
  otherBuildings(faction: FactionKey): Building[][] {
    const onMenu = new Set(this.buildMenu(faction).flatMap((m) => m.tiers.map((t) => t.id)));
    const families: Building[][] = [];
    const placed = new Set<string>();
    for (const b of this.all("building").filter((x) => x.faction === faction).sort((a, b) => a.id.localeCompare(b.id))) {
      if (onMenu.has(b.id) || placed.has(b.id)) continue;
      const t = this.tiers(b);
      t.forEach((x) => placed.add(x.id));
      families.push(t);
    }
    return families;
  }

  units(faction: FactionKey): UnitGroups {
    const g: UnitGroups = { buildable: [], heroes: [], variants: [], other: [] };
    const byName = (a: Unit, b: Unit) => this.displayName(a.id).localeCompare(this.displayName(b.id));
    for (const u of this.all("unit").filter((x) => x.faction === faction)) {
      if (u.produced_by?.length && u.is_hero) g.heroes.push(u);
      else if (u.produced_by?.length) g.buildable.push(u);
      else if (u.converted_from?.length) g.variants.push(u);
      else g.other.push(u);
    }
    g.buildable.sort(byName);
    g.heroes.sort(byName);
    g.variants.sort(byName);
    g.other.sort(byName);
    return g;
  }

  research(faction: FactionKey): Research[] {
    return this.all("research").filter((r) => r.faction === faction)
      .sort((a, b) => this.displayName(a.id).localeCompare(this.displayName(b.id)));
  }

  stratagems(faction: FactionKey): Stratagem[] {
    const set = this.all("stratagem_set").find((s: StratagemSet) => s.faction === faction);
    return (set?.stratagems ?? []).map((id) => this.get<Stratagem>(id)).filter((s): s is Stratagem => Boolean(s));
  }

  /** What refers to this entity other than where it is offered: for research, what it unlocks or changes. */
  requiredBy(id: string): string[] {
    const e = this.get(id);
    if (!e) return [];
    const offered = new Set(((e as { offered_by?: unknown[] }).offered_by ?? []).map((x) => (typeof x === "string" ? x : (x as { owner: string }).owner)));
    const out: string[] = [];
    for (const ids of Object.values(e.links_in)) {
      for (const x of ids ?? []) if (x !== id && !offered.has(x) && !out.includes(x)) out.push(x);
    }
    return out;
  }

  search(query: string, limit = 60): Entity[] {
    const q = query.trim().toLowerCase();
    if (!q) return [];
    const hits: { e: Entity; score: number }[] = [];
    for (const k of KINDS) {
      for (const e of Object.values(this.data.entities[k] ?? {}) as Entity[]) {
        const name = this.displayName(e.id).toLowerCase();
        const hay = `${name} ${e.id.toLowerCase()} ${(e.label ?? "").toLowerCase()} ${(this.notes.get(e.id)?.notes ?? "").toLowerCase()}`;
        if (!hay.includes(q)) continue;
        const score = name.startsWith(q) ? 0 : name.includes(q) ? 1 : 2;
        hits.push({ e, score });
      }
    }
    hits.sort((a, b) => a.score - b.score || this.displayName(a.e.id).localeCompare(this.displayName(b.e.id)));
    return hits.slice(0, limit).map((h) => h.e);
  }

  /** Progress for the names page. */
  namingProgress(kinds: Kind[] = NAMEABLE_KINDS): { named: number; total: number } {
    let named = 0;
    let total = 0;
    for (const k of kinds) {
      for (const id of Object.keys(this.data.entities[k] ?? {})) {
        total++;
        if (this.isNamed(id)) named++;
      }
    }
    return { named, total };
  }
}

// Turns conditions, effects, buffs and costs into short readable lines.
// A line is a list of segments: plain text, or a reference to another entity (the page renders
// those as links with the current display name). Unknown types fall back to their raw name and
// parameters, so new game content still shows up after a patch.

import type { Action, BuffBlock, Condition, Cost } from "./types";

export type Segment = string | { ref: string };
export type Line = Segment[];

export interface Lookup {
  has(id: string): boolean;
}

const RESOURCE_WORDS: Record<string, string> = {
  req: "Requisition", power: "Power", waaagh: "WAAAGH!", noosphere: "Noosphere", dominion: "Dominion",
};

/** "250 Requisition, 40 Power, needs 18 WAAAGH!" ; WAAAGH! is a threshold, not spent. */
export function costText(cost: Cost | undefined): string {
  const parts: string[] = [];
  let waaagh: string | null = null;
  for (const [k, v] of Object.entries(cost ?? {})) {
    if (v == null || v === 0) continue;
    if (k === "waaagh") waaagh = `needs ${fmt(v)} WAAAGH!`;
    else parts.push(`${fmt(v)} ${RESOURCE_WORDS[k] ?? k}`);
  }
  if (waaagh) parts.push(waaagh);
  return parts.length ? parts.join(", ") : "Free";
}

export function fmt(n: unknown): string {
  if (typeof n !== "number") return String(n);
  if (Number.isInteger(n)) return n.toLocaleString("en-US");
  return Number(n.toFixed(2)).toString();
}

export function seconds(n: number | undefined | null): string {
  if (n == null) return "";
  if (n < 90) return `${fmt(n)} s`;
  const m = Math.floor(n / 60);
  const s = Math.round(n % 60);
  return `${m}:${String(s).padStart(2, "0")}`;
}

/** "MaxHealth" -> "max health", "RequisitionUpkeepMultiplier" -> "requisition upkeep multiplier" */
export function words(name: string): string {
  return name.replace(/([a-z0-9])([A-Z])/g, "$1 $2").replace(/([A-Z])([A-Z][a-z])/g, "$1 $2").replace(/_/g, " ").toLowerCase();
}

/** Tag class names as words: TypeStructure_HQ -> "HQ structures", Resource_Requisition -> "requisition points" */
export function tagText(tag: string): string {
  const known: Record<string, string> = {
    Resource_Requisition: "requisition points",
    TypeProduction_Reserve: "reserve units",
    TypeStructure_HQ: "HQs",
    TypeStructure_Production: "production buildings",
    TypeStructure_Turret: "turrets",
    TypeStructure_Fortification: "fortifications",
    Type_Structure: "structures",
  };
  return known[tag] ?? words(tag.replace(/^Type(Structure|Unit|Production)?_/, ""));
}

function isRef(v: unknown, look?: Lookup): v is string {
  return typeof v === "string" && (look ? look.has(v) : /^[a-z]+_[a-z]/.test(v));
}

function refOrText(v: unknown, look?: Lookup): Segment {
  return isRef(v, look) ? { ref: v } : String(v);
}

function refList(v: unknown, look?: Lookup, sep = ", "): Line {
  const arr = Array.isArray(v) ? v : [v];
  const out: Line = [];
  arr.forEach((x, i) => {
    if (i) out.push(sep);
    if (x && typeof x === "object" && "Structure" in (x as object)) {
      const o = x as { Structure: unknown; Amount?: number };
      out.push(refOrText(o.Structure, look));
      if (o.Amount && o.Amount > 1) out.push(` ×${o.Amount}`);
    } else out.push(refOrText(x, look));
  });
  return out;
}

/** Fallback: the raw type, then its parameters with references linked. */
/** Parameter names carry a lot of noise ("LifeTimeSimulationData"); drop the boilerplate words. */
function paramWords(k: string): string {
  return words(k.replace(/SimulationData$|Data$/, "")) || words(k);
}

/** One parameter value: ids become links, nested records are spelled out, numbers stay raw (many are codes or flags). */
function paramValue(v: unknown, look?: Lookup): Line {
  if (isRef(v, look) || (Array.isArray(v) && v.length && v.every((x) => isRef(x, look)))) return refList(v, look);
  if (v && typeof v === "object") {
    const parts = Object.entries(v as Record<string, unknown>).filter(([, x]) => x !== 0 && x !== null && x !== "" && x !== false);
    const out: Line = [];
    parts.forEach(([k, x], i) => {
      if (i) out.push(", ");
      out.push(`${paramWords(k)} `, ...paramValue(x, look));
    });
    return out.length ? out : ["none"];
  }
  if (typeof v === "number") return [String(Math.round(v * 1000) / 1000)];
  return [String(v)];
}

function generic(type: string, params: Record<string, unknown> | undefined, look?: Lookup): Line {
  const line: Line = [words(type)];
  const entries = Object.entries(params ?? {}).filter(([, v]) => v !== 0 && v !== null && v !== "" && v !== false);
  if (entries.length) {
    line.push(" (");
    entries.forEach(([k, v], i) => {
      if (i) line.push(", ");
      const isList = isRef(v, look) || (Array.isArray(v) && v.length && v.every((x) => isRef(x, look)));
      line.push(`${paramWords(k)}${isList ? ": " : " "}`, ...paramValue(v, look));
    });
    line.push(")");
  }
  return line;
}

// ----------------------------------------------------------------------------- conditions

export function conditionLine(c: Condition, look?: Lookup): Line {
  const p = c.params ?? {};
  let line: Line;
  switch (c.type) {
    case "HasStructure":
      line = [{ ref: String(p.Structure) }];
      if (typeof p.Amount === "number" && p.Amount > 1) line.push(` ×${p.Amount}`);
      line = c.not ? ["no ", ...line] : ["has ", ...line];
      return line;
    case "HasStructureSet": {
      const n = (p.EntriesNeededForFulfillment as number) ?? 1;
      const list = p.Structures as unknown[];
      const lead = c.not ? (n === 1 ? "none of: " : `fewer than ${n} of: `) : n === 1 ? "any of: " : `${n} of: `;
      line = [lead, ...refList(list, look)];
      if (p.NeedsUniqueEntries && n > 1) line.push(" (different ones)");
      return line;
    }
    case "HasUpgrade":
      return [c.not ? "without upgrade " : "upgrade ", { ref: String(p.Upgrade) }];
    case "HasUpgradeInProgress":
      return [{ ref: String(p.Upgrade) }, c.not ? " not in progress" : " in progress"];
    case "HasResearchFulfilled":
      return [c.not ? "not researched: " : "researched: ", { ref: String(p.Research) }];
    case "HasResearchSet": {
      const n = (p.EntriesNeededForFulfillment as number) ?? 1;
      return [c.not ? `fewer than ${n} researched of: ` : `${n} researched of: `, ...refList(p.Researches, look)];
    }
    case "HasNoosphereNetworkLevelBeenAchieved":
    case "HasNoosphereNetworkLevel":
      return [`${c.not ? "below " : ""}Noosphere network level ${fmt(p.Level)}`];
    case "IsHeroUnspawned":
      return [{ ref: String(p.HeroUnit) }, c.not ? " is on the field" : " is not on the field"];
    case "HasUnitAmount":
      return [{ ref: String(p.UnitData) }, ` count, comparison ${fmt(p.Comparison)} with ${fmt(p.Amount)}${c.not ? " (inverted)" : ""}`];
    case "HasConquerProgress": {
      const pct = Math.round(Number(p.ConquerPercentage ?? 0) * 100);
      line = pct === 100 ? ["point fully captured"] : [`point captured to ${pct}% (compare type ${p.CompareType ?? 0})`];
      return c.not ? ["not ", ...line] : line;
    }
    case "HasDistanceToStructure":
      // CompareType 0 is the only value in the data, used for "placed near your HQ"; read as within
      line = p.CompareType === 0 || p.CompareType == null
        ? [`within ${fmt(p.Distance)} of `, { ref: String(p.Structure) }]
        : [`distance to `, { ref: String(p.Structure) }, ` vs ${fmt(p.Distance)} (compare type ${p.CompareType})`];
      return c.not ? ["not ", ...line] : line;
    case "Or":
      line = [c.not ? "none of: " : "any of: "];
      (c.any ?? []).forEach((sub, i) => {
        if (i) line.push(" | ");
        line.push(...conditionLine(sub, look));
      });
      return line;
    case "IsRetreating":
      return [c.not ? "not retreating" : "retreating"];
    default:
      return c.not ? ["not ", ...generic(c.type, p, look)] : generic(c.type, p, look);
  }
}

/**
 * The game shows some options as a locked preview: a visible condition plus a hidden copy of it
 * turned around, so the option can never be used here and the tooltip says what unlocks it.
 * The usable copy sits on the next tier. Pull those pairs out so they can be described plainly.
 */
export function splitPreview(list: Condition[] | undefined): { preview: Condition[]; rest: Condition[] } {
  const all = list ?? [];
  const same = (a: Condition, b: Condition) =>
    a.type === b.type && JSON.stringify(a.params ?? {}) === JSON.stringify(b.params ?? {}) && Boolean(a.not) !== Boolean(b.not);
  const used = new Set<number>();
  const preview: Condition[] = [];
  all.forEach((c, i) => {
    if (c.hidden_in_tooltip || used.has(i)) return;
    const j = all.findIndex((h, k) => k !== i && !used.has(k) && h.hidden_in_tooltip && same(c, h));
    if (j >= 0) {
      used.add(i);
      used.add(j);
      preview.push(c);
    }
  });
  return { preview, rest: all.filter((_, i) => !used.has(i)) };
}

/** Condition lines with locked previews spelled out. */
export function conditionLines(list: Condition[] | undefined, look?: Lookup): Line[] {
  const { preview, rest } = splitPreview(list);
  return [
    ...preview.map((c): Line => ["shown here locked; unlocks with ", ...conditionLine(c, look), " (usable on the next tier)"]),
    ...rest.map((c) => conditionLine(c, look)),
  ];
}

// ----------------------------------------------------------------------------- buffs

export function modifierText(m: BuffBlock["modifier"]): string {
  if (!m) return "";
  const parts: string[] = [];
  if (m.rel) parts.push(`${m.rel > 0 ? "+" : ""}${fmt(Math.round(m.rel * 1000) / 10)}%`);
  if (m.abs) parts.push(`${m.abs > 0 ? "+" : ""}${fmt(m.abs)}`);
  if (m.mult) parts.push(`×${fmt(m.mult)} (multiplicative)`);
  return parts.join(" and ") || "no change";
}

export function buffLine(b: BuffBlock): Line {
  const stats = b.stats.map((s) => (typeof s === "string" ? words(s) : words(s.stat))).join(", ");
  const line: Line = [stats || "effect"];
  const mod = modifierText(b.modifier);
  if (b.modifier) line.push(` ${mod}`);
  const t = b.targets;
  if (t?.has?.length) line.push(` for ${t.has.map(tagText).join(" and ")}`);
  if (t?.any?.length) line.push(` for any of ${t.any.map(tagText).join(", ")}`);
  if (t?.none?.length) line.push(` except ${t.none.map(tagText).join(", ")}`);
  return line;
}

// ----------------------------------------------------------------------------- actions

export interface ActionText {
  line: Line;
  children?: { label: string; items: ActionText[] }[];
}

export function actionText(a: Action, look?: Lookup): ActionText {
  const p = a.params ?? {};
  switch (a.action) {
    case "CreateStatsEntity":
    case "CreateOwnedBuff":
      return { line: a.buff ? buffLine(a.buff) : generic(a.action, p, look) };
    case "CreateBuff": {
      const line: Line = ["applies ", refOrText(p.MultipleComponentBasedBuffData ?? p.Buff, look)];
      if (typeof p.BuffDuration === "number" && p.BuffDuration > 0) line.push(` for ${seconds(p.BuffDuration)}`);
      return { line };
    }
    case "ConvertStructure":
      return { line: ["becomes ", refOrText(p.StructureData ?? p.Structure, look)] };
    case "ReplaceStructure": {
      const targets = Array.isArray(p.ReplaceStructureDatas)
        ? (p.ReplaceStructureDatas as { Structure?: string }[]).map((d) => d.Structure).filter(Boolean)
        : [p.Structure];
      return { line: ["replaced by ", ...refList(targets, look, " or ")] };
    }
    case "ConvertUnit":
      return { line: ["squad becomes ", refOrText(p.UnitData ?? p.Unit, look)] };
    case "ReplaceModelsInUnit":
      return { line: ["swaps ", ...refList(p.AffectedModels, look), " for ", refOrText(p.ReplacementModel, look)] };
    case "ReplaceModelInUnit":
      return { line: ["swaps one of ", ...refList(p.ReplaceableModelDatas, look), " for ", refOrText(p.ModelData, look)] };
    case "AddDefaultModelToUnit":
      return { line: [`adds ${p.Amount && p.Amount !== 1 ? fmt(p.Amount) + " models" : "a model"} to the squad`] };
    case "AddModelToUnit":
      return { line: [`adds ${fmt(p.Amount ?? 1)} × `, refOrText(p.ModelData, look), " to the squad"] };
    case "AddVehicleToUnit":
      return { line: [`adds ${fmt(p.Amount ?? 1)} × `, refOrText(p.VehicleData, look), " to the squad"] };
    case "ReplaceVehicleInUnit":
      return { line: ["swaps the vehicle for ", refOrText(p.Vehicle, look)] };
    case "AssignAbility":
      return { line: ["grants ", refOrText(p.Ability, look)] };
    case "SpawnStructure": {
      const line: Line = ["places ", refOrText(p.Structure, look)];
      // phases count from 1: marker, construction site, finished (a research named "skipmarker" picks phase 2)
      const phase = { 1: " as a construction marker", 2: " as a construction site, skipping the marker", 3: " already finished" }[
        p.StructurePhase as 1 | 2 | 3
      ];
      if (phase) line.push(phase);
      return { line };
    }
    case "SpawnUnit":
      return { line: ["spawns ", refOrText(p.UnitData ?? p.Unit, look)] };
    case "PowerGeneratorUpgrade":
      return { line: [`power generator stage ${fmt(p.UpgradeStage)}: `, refOrText(p.ConstructionOptionData, look)] };
    case "RegisterVeterancyStartingLevel":
      return { line: [`start at veterancy level ${fmt(p.StartingLevel ?? "?")}: `, ...refList(p.Units, look)] };
    case "AddReserveSlots":
      return { line: [`+${fmt(p.Amount ?? p.Slots ?? "?")} reserve slots`] };
    case "Conditional": {
      const cond: Line = [];
      (a.conditions ?? []).forEach((c, i) => {
        if (i) cond.push(" and ");
        cond.push(...conditionLine(c, look));
      });
      const children: ActionText["children"] = [];
      if (a.fulfilledActions?.length) children.push({ label: "then", items: a.fulfilledActions.map((x) => actionText(x, look)) });
      if (a.failedActions?.length) children.push({ label: "otherwise", items: a.failedActions.map((x) => actionText(x, look)) });
      return { line: ["if ", ...cond], children };
    }
    default:
      return { line: generic(a.action, p, look) };
  }
}

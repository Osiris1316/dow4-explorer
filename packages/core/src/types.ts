// The game data this app reads: multiplayer.json from dow4_normalize.py, schema version 1.
// Field meanings are in the project doc "dow4-data-format.md". Only fields the app uses are typed
// strictly; everything else is still there at runtime and shows in the raw view.

export const KINDS = [
  "building", "construction", "unit", "model", "vehicle", "weapon", "research", "upgrade",
  "ability", "buff", "veterancy", "stratagem", "stratagem_set",
] as const;
export type Kind = (typeof KINDS)[number];

export type FactionKey = "spm" | "ork" | "nec" | "adm" | "imp" | "com";
export type ResourceKey = "req" | "power" | "waaagh" | "noosphere" | "dominion";
export type Cost = Partial<Record<ResourceKey | string, number>>;

export interface Condition {
  type: string;
  not?: boolean;
  on_target?: boolean;
  params?: Record<string, unknown>;
  any?: Condition[];
  tooltip_key?: string;
  hidden_in_tooltip?: boolean;
}

export interface BuffBlock {
  stats: (string | { stat: string; [k: string]: unknown })[];
  modifier?: { abs: number; rel: number; mult: number; base?: Record<string, unknown> };
  targets?: { has?: string[]; any?: string[]; none?: string[] };
  other?: { type: string; [k: string]: unknown }[];
}

export interface Action {
  action: string;
  params?: Record<string, unknown>;
  buff?: BuffBlock;
  conditions?: Condition[];
  fulfilledActions?: Action[];
  failedActions?: Action[];
  actions?: Action[];
  stepActions?: Action[];
  base?: Record<string, unknown>;
}

export interface Ui {
  icon?: string;
  card?: string;
  loc_name?: string;
  loc_description?: string;
  loc_profile?: string;
  power_level?: number;
  [k: string]: unknown;
}

export interface EntityBase {
  id: string;
  kind: Kind;
  faction: FactionKey | null;
  modes: string[];
  name?: string;
  label?: string;
  ui?: Ui;
  base?: Record<string, unknown>;
  flags?: string[];
  reached_from?: string;
  links_out: Partial<Record<Kind, string[]>>;
  links_in: Partial<Record<Kind, string[]>>;
  [k: string]: unknown;
}

export interface UpgradeSlot {
  slot: string;
  slot_type?: number;
  preinstalled?: string;
  options: { upgrade: string; conditions?: Condition[] }[];
}

export interface Building extends EntityBase {
  kind: "building";
  family: string;
  tier: number | null;
  health?: number;
  armor?: number;
  vision?: number;
  tags: string[];
  spawn_tags: string[];
  phases: { type: string; health?: number; armor?: number; construction_points?: number }[];
  builds: { unit: string; cost: Cost; time?: number; conditions?: Condition[]; on_built?: Action[]; refunds_on_death?: boolean }[];
  research: { research: string; conditions?: Condition[] }[];
  upgrade_slots: UpgradeSlot[];
  weapons: { name?: string; weapon: string }[];
  abilities: string[];
  constructed_via?: string[];
  upgrades_to?: { building: string; via: string }[];
  upgraded_from?: { building: string; via: string }[];
  /** Neutral map structures captured into a faction's version (requisition points into listening posts). */
  turns_into?: { building: string; via: string }[];
  turned_from?: { building: string; via: string }[];
}

export interface Construction extends EntityBase {
  kind: "construction";
  building: string;
  cost: Cost;
  display_order?: number;
  hidden: boolean;
  conditions: Condition[];
  placement_effects: Action[];
}

export interface Unit extends EntityBase {
  kind: "unit";
  base_unit?: string;
  squad: { model?: string; vehicle?: string; count: number }[];
  armor?: number;
  invulnerable_save?: number;
  vision?: number;
  ranged_range?: number;
  melee_range?: number;
  forced_retreat_time?: number;
  upkeep: Cost;
  population?: number;
  is_hero: boolean;
  veterancy?: string;
  upgrade_slots: UpgradeSlot[];
  abilities: string[];
  builds_structures: string[];
  produced_by?: { building: string; cost: Cost; time?: number }[];
  converts_to?: { unit: string; via: string }[];
  converted_from?: { unit: string; via: string }[];
}

export interface Model extends EntityBase {
  kind: "model";
  health?: number;
  armour_of_contempt?: number;
  speed: Record<string, number>;
  weapons: { name?: string; weapon: string }[];
  ui_damage: Record<string, number>;
}

export interface Vehicle extends EntityBase {
  kind: "vehicle";
  health?: number;
  armour_of_contempt?: number;
  speed?: number;
  weapons: { name?: string; weapon: string }[];
  ui_damage: Record<string, number>;
}

export interface Weapon extends EntityBase {
  kind: "weapon";
  damage?: number;
  damage_is_per_minute: boolean;
  armor_penetration?: number;
  blast_damage?: number;
  blast_radius?: number;
  min_range?: number;
  max_range?: number;
  cooldown?: number;
  damage_efficiencies: { tag: number; efficiency: number }[];
  stats: Record<string, unknown>;
}

export interface Research extends EntityBase {
  kind: "research";
  time?: number;
  cost: Cost;
  depends_on?: string;
  conditions: Condition[];
  effects: Action[];
  offered_by?: string[];
}

export interface Upgrade extends EntityBase {
  kind: "upgrade";
  slot?: string;
  time?: number;
  cost: Cost;
  removable: boolean;
  effects: Action[];
  offered_by?: { owner: string; slot: string }[];
}

export interface Ability extends EntityBase {
  kind: "ability";
  cooldown?: number;
  range?: number;
  duration?: number;
  radius?: number;
  max_charges?: number;
  conditions: Condition[];
  actions: Record<string, Action[]>;
}

export interface Buff extends EntityBase {
  kind: "buff";
  common?: BuffBlock;
  effects: BuffBlock[];
}

export interface Veterancy extends EntityBase {
  kind: "veterancy";
  xp_per_level: number[];
  level_thresholds: number[];
  level_buffs: { buff: string; stats: BuffBlock["stats"]; targets?: BuffBlock["targets"]; per_level: { abs: number; rel: number; mult: number }[] }[];
}

export interface Stratagem extends EntityBase {
  kind: "stratagem";
  command_points?: number;
  cooldown?: number;
  delay?: number;
  area_radius?: number;
  conditions: Condition[];
  steps: { delay?: number; random_offset?: number; actions: Action[] }[];
}

export interface StratagemSet extends EntityBase {
  kind: "stratagem_set";
  stratagems: string[];
}

export type Entity = Building | Construction | Unit | Model | Vehicle | Weapon | Research | Upgrade | Ability | Buff
  | Veterancy | Stratagem | StratagemSet;

export interface GameData {
  meta: {
    schema_version: number;
    build: string;
    version: string;
    extracted_at?: string;
    normalized_at?: string;
    mode?: string;
    counts: Record<string, number>;
  };
  enums: {
    factions: Record<string, { id: number; name: string }>;
    resources: Record<string, string>;
    kinds: string[];
  };
  entities: { [K in Kind]: Record<string, Extract<Entity, { kind: K }>> };
}

/** What you have written about an entity. Lives in D1, keyed by the game id, survives patches. */
export interface Note {
  id: string;
  kind: string;
  name: string | null;
  notes: string | null;
  updated_at: string;
}

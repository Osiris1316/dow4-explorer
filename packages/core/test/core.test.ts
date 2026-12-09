import { existsSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  Catalog, actionText, buffLine, cleanNote, conditionLine, costText, namesFile, prettyId, seconds, splitPreview,
  type GameData, type Line,
} from "../src";

const flat = (line: Line) => line.map((s) => (typeof s === "string" ? s : `[${s.ref}]`)).join("");

describe("text", () => {
  it("writes costs with WAAAGH! as a threshold", () => {
    expect(costText({ req: 250, power: 40, waaagh: 18 })).toBe("250 Requisition, 40 Power, needs 18 WAAAGH!");
    expect(costText({})).toBe("Free");
    expect(costText({ dominion: 120 })).toBe("120 Dominion");
  });

  it("writes times", () => {
    expect(seconds(15)).toBe("15 s");
    expect(seconds(180)).toBe("3:00");
    expect(seconds(210)).toBe("3:30");
  });

  it("makes ids readable", () => {
    expect(prettyId("unit_spm_intercessor_boltrifle_default")).toBe("Intercessor boltrifle");
    expect(prettyId("bdg_nec_hq_s1")).toBe("Hq");
  });

  it("writes conditions with links", () => {
    expect(flat(conditionLine({ type: "HasStructure", params: { Structure: "bdg_a_s1", Amount: 2 } }))).toBe("has [bdg_a_s1] ×2");
    expect(
      flat(
        conditionLine({
          type: "HasStructureSet",
          params: { Structures: [{ Structure: "bdg_a" }, { Structure: "bdg_b" }], EntriesNeededForFulfillment: 2, NeedsUniqueEntries: 1 },
        }),
      ),
    ).toBe("2 of: [bdg_a], [bdg_b] (different ones)");
    expect(
      flat(conditionLine({ type: "Or", any: [{ type: "HasResearchFulfilled", params: { Research: "res_x" } }, { type: "HasUpgrade", params: { Upgrade: "upg_y" } }] })),
    ).toBe("any of: researched: [res_x] | upgrade [upg_y]");
    expect(flat(conditionLine({ type: "HasStructureSet", not: true, params: { Structures: [{ Structure: "bdg_a" }], EntriesNeededForFulfillment: 1 } })))
      .toBe("none of: [bdg_a]");
    expect(flat(conditionLine({ type: "HasNoosphereNetworkLevelBeenAchieved", params: { Level: 4 } }))).toBe("Noosphere network level 4");
    expect(flat(conditionLine({ type: "SomethingNew", params: { Speed: 3 } }))).toBe("something new (speed 3)");
  });

  it("writes effects", () => {
    expect(flat(buffLine({ stats: ["MaxHealth"], modifier: { abs: 250, rel: 0, mult: 0 }, targets: { has: ["Resource_Requisition"] } })))
      .toBe("max health +250 for requisition points");
    expect(flat(buffLine({ stats: ["RequisitionUpkeepMultiplier"], modifier: { abs: 0, rel: -0.2, mult: 0 } })))
      .toBe("requisition upkeep multiplier -20%");
    expect(flat(actionText({ action: "ConvertStructure", params: { StructureData: "bdg_x_s2" } }).line)).toBe("becomes [bdg_x_s2]");
    expect(flat(actionText({ action: "ReplaceStructure", params: { ReplaceStructureDatas: [{ Structure: "bdg_a" }, { Structure: "bdg_b" }] } }).line))
      .toBe("replaced by [bdg_a] or [bdg_b]");
    const cond = actionText({
      action: "Conditional",
      conditions: [{ type: "HasResearchFulfilled", params: { Research: "res_r" } }],
      fulfilledActions: [{ action: "SpawnStructure", params: { Structure: "bdg_q" } }],
    });
    expect(flat(cond.line)).toBe("if researched: [res_r]");
    expect(cond.children?.[0].label).toBe("then");
  });
});

describe("notes", () => {
  it("cleans input", () => {
    const ok = cleanNote("bdg_spm_hq_s1", { kind: "building", name: "  Chapter Keep ", notes: "" });
    expect(ok).toEqual({ ok: true, value: { id: "bdg_spm_hq_s1", kind: "building", name: "Chapter Keep", notes: null } });
    expect(cleanNote("bad id!", {}).ok).toBe(false);
    expect(cleanNote("bdg_x", { name: 5 }).ok).toBe(false);
    expect(cleanNote("bdg_x", { name: "x".repeat(200) }).ok).toBe(false);
  });

  it("spots locked previews: a condition plus its hidden inverse", () => {
    const vis = { type: "HasUpgrade", params: { Upgrade: "upg_x" } };
    const hid = { type: "HasUpgrade", not: true, hidden_in_tooltip: true, params: { Upgrade: "upg_x" } };
    const other = { type: "HasStructure", params: { Structure: "bdg_y" } };
    const { preview, rest } = splitPreview([vis, hid, other]);
    expect(preview).toEqual([vis]);
    expect(rest).toEqual([other]);
    expect(splitPreview([vis]).preview).toEqual([]);
  });

  it("exports the normalizer's names file", () => {
    const out = namesFile([
      { id: "bdg_b", kind: "building", name: "B", notes: null, updated_at: "" },
      { id: "bdg_a", kind: "building", name: "A", notes: null, updated_at: "" },
      { id: "res_c", kind: "research", name: null, notes: "only notes", updated_at: "" },
    ]);
    expect(out).toEqual({ building: { bdg_a: "A", bdg_b: "B" } });
    expect(Object.keys(out.building)).toEqual(["bdg_a", "bdg_b"]);
  });
});

// Checks against the real data when it has been imported (pnpm data:import); skipped otherwise.
const manifestUrl = new URL("../../web/public/data/manifest.json", import.meta.url);
const real = existsSync(manifestUrl)
  ? (JSON.parse(readFileSync(new URL(`../../web/public/data/${JSON.parse(readFileSync(manifestUrl, "utf8")).current}`, import.meta.url), "utf8")) as GameData)
  : null;

describe.skipIf(!real)("real data", () => {
  // the body is still collected when skipped, so don't build a catalog from nothing
  const cat = real ? new Catalog(real) : (null as unknown as Catalog);

  it("has the four playable factions", () => {
    expect(cat.factions().map((f) => f.key)).toEqual(["spm", "ork", "nec", "adm"]);
  });

  it("builds menus in display order", () => {
    const spm = cat.buildMenu("spm");
    expect(spm.length).toBeGreaterThanOrEqual(8);
    const orders = spm.map((m) => m.construction.display_order ?? 0);
    expect([...orders].sort((a, b) => a - b)).toEqual(orders);
  });

  it("follows building tiers", () => {
    const hq = cat.get("bdg_nec_hq_s1");
    if (hq?.kind !== "building") throw new Error("no Necron HQ");
    expect(cat.tiers(hq).map((t) => t.id)).toEqual(["bdg_nec_hq_s1", "bdg_nec_hq_s2", "bdg_nec_hq_s3", "bdg_nec_hq_s4"]);
    const s3 = cat.get("bdg_nec_hq_s3");
    if (s3?.kind !== "building") throw new Error("no tier 3");
    expect(cat.tiers(s3)[0].id).toBe("bdg_nec_hq_s1");
  });

  it("keeps captured points out of faction tiers", () => {
    const lp = cat.get("bdg_spm_listeningpost_s1");
    if (lp?.kind !== "building") throw new Error("no listening post");
    expect(cat.tiers(lp)[0].id).toBe("bdg_spm_listeningpost_s1");
  });

  it("prefers your name, then the label", () => {
    const withNote = cat.withNotes([{ id: "bdg_spm_hq_s1", kind: "building", name: "Chapter Keep", notes: null, updated_at: "" }]);
    expect(withNote.displayName("bdg_spm_hq_s1")).toBe("Chapter Keep");
    expect(cat.displayName("bdg_spm_hq_s1")).toBe("Headquarter");
    expect(withNote.isNamed("bdg_spm_hq_s1")).toBe(true);
  });

  it("names a build menu entry after its building", () => {
    const withNote = cat.withNotes([{ id: "bdg_spm_hq_s1", kind: "building", name: "Chapter Keep", notes: null, updated_at: "" }]);
    expect(withNote.displayName("con_spm_hq_s1")).toBe("Chapter Keep");
  });

  it("finds what a research unlocks when it has no direct effect", () => {
    const r = cat.all("research").find((x) => x.effects.length === 0 && cat.requiredBy(x.id).length > 0);
    expect(r).toBeTruthy();
    expect(cat.requiredBy(r!.id)).not.toContain((r!.offered_by ?? [])[0]);
  });

  it("names weapons after what carries them", () => {
    expect(cat.displayName("wpn_spm_intercessor_boltrifle")).toBe("Bolt Rifle");
  });

  it("groups units", () => {
    const g = cat.units("spm");
    expect(g.buildable.length).toBeGreaterThan(5);
    expect(g.heroes.every((u) => u.is_hero)).toBe(true);
    expect(g.variants.every((u) => u.converted_from?.length)).toBe(true);
  });

  it("describes every multiplayer condition and effect without throwing", () => {
    const look = { has: (id: string) => Boolean(cat.get(id)) };
    let n = 0;
    const walk = (v: unknown): void => {
      if (Array.isArray(v)) v.forEach(walk);
      else if (v && typeof v === "object") {
        const o = v as Record<string, unknown>;
        if (typeof o.action === "string") {
          actionText(o as never, look);
          n++;
        }
        if (typeof o.type === "string" && ("params" in o || "any" in o || "not" in o)) {
          conditionLine(o as never, look);
          n++;
        }
        Object.values(o).forEach(walk);
      }
    };
    walk(real!.entities);
    expect(n).toBeGreaterThan(1000);
  });

  it("finds things by name or id", () => {
    expect(cat.search("intercessor").length).toBeGreaterThan(0);
    expect(cat.search("bdg_spm_hq_s1")[0].id).toBe("bdg_spm_hq_s1");
  });
});

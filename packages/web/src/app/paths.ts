// Every address in the app is built here, so links stay consistent as pages are added.
export const paths = {
  home: () => "/",
  faction: (key: string, tab?: string) => `/factions/${key}${tab && tab !== "buildings" ? `/${tab}` : ""}`,
  entity: (id: string) => `/e/${encodeURIComponent(id)}`,
  names: () => "/names",
  search: (q?: string) => (q ? `/search?q=${encodeURIComponent(q)}` : "/search"),
};

export const FACTION_TABS = ["buildings", "units", "research", "stratagems"] as const;
export type FactionTab = (typeof FACTION_TABS)[number];

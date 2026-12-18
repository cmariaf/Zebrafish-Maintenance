export const CATEGORIES = {
  tank_cleanliness: "Tank cleanliness",
  hose_cleanliness: "Water-flow hoses",
  equipment: "Equipment out of service",
  area_dirty: "Area dirty on arrival",
  water_quality: "Water quality / system",
  fish_health: "Fish health",
  other: "Other",
} as const;
export type Category = keyof typeof CATEGORIES;

export const SEVERITIES = { info: "FYI", normal: "Needs attention", urgent: "Urgent" } as const;
export type Severity = keyof typeof SEVERITIES;

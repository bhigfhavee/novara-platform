export type HubApplication = {
  name: string;
  mark: string;
  description: string;
  featured?: boolean;
};

export const hubApplications = [
  {
    name: "NOVARA Intelligent",
    mark: "NI",
    description: "A planned AI workspace for research, thinking, creation, and everyday productivity.",
    featured: true,
  },
  {
    name: "NOVARA Drive",
    mark: "ND",
    description: "A planned home for files, documents, and shared work.",
  },
  {
    name: "NOVARA Business",
    mark: "NB",
    description: "Planned tools for team coordination and business operations.",
  },
  {
    name: "NOVARA Image Studio",
    mark: "IS",
    description: "Planned image creation and editing tools.",
  },
  {
    name: "NOVARA Website Studio",
    mark: "WS",
    description: "Planned website creation and publishing tools.",
  },
  {
    name: "NOVARA Video Studio",
    mark: "VS",
    description: "Planned video creation and editing tools.",
  },
  {
    name: "NOVARA Education",
    mark: "NE",
    description: "Planned learning and educational services.",
  },
  {
    name: "NOVARA Market",
    mark: "NM",
    description: "A planned marketplace for digital products and services.",
  },
] as const satisfies readonly HubApplication[];

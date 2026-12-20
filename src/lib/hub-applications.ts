export type HubApplication = {
  name: string;
  mark: string;
  category: string;
  audience: string;
  description: string;
  stage: "Available" | "Coming soon";
  featured?: boolean;
};

export const hubApplications: readonly HubApplication[] = [
  {
    name: "NOVARA Intelligent",
    mark: "NI",
    category: "AI assistant",
    audience: "Individuals and professionals",
    description: "Explore ideas, write, learn and solve problems.",
    stage: "Available",
    featured: true,
  },
  {
    name: "NOVARA Drive",
    mark: "ND",
    category: "Cloud storage",
    audience: "Individuals and teams",
    description: "A secure place to organise files, documents, and shared work across your NOVARA workspace.",
    stage: "Coming soon",
  },
  {
    name: "NOVARA Business",
    mark: "NB",
    category: "Business operations",
    audience: "Businesses and teams",
    description: "Connected tools for coordinating people, projects, and everyday business operations.",
    stage: "Coming soon",
  },
  {
    name: "NOVARA Image Studio",
    mark: "IS",
    category: "Image creation",
    audience: "Creators and businesses",
    description: "Tools for creating, refining, and editing visual content for personal and professional use.",
    stage: "Coming soon",
  },
  {
    name: "NOVARA Website Studio",
    mark: "WS",
    category: "Website creation",
    audience: "Creators and businesses",
    description: "A guided way to design, build, and publish websites without a complicated workflow.",
    stage: "Coming soon",
  },
  {
    name: "NOVARA Video Studio",
    mark: "VS",
    category: "Video creation",
    audience: "Creators and teams",
    description: "A future workspace for producing and editing video content in one connected workflow.",
    stage: "Coming soon",
  },
  {
    name: "NOVARA Education",
    mark: "NE",
    category: "Learning",
    audience: "Students and educators",
    description: "Digital learning services designed to support students, educators, and institutions.",
    stage: "Coming soon",
  },
  {
    name: "NOVARA Market",
    mark: "NM",
    category: "Marketplace",
    audience: "Customers and providers",
    description: "A planned destination to discover and access useful digital products and services.",
    stage: "Coming soon",
  },
];

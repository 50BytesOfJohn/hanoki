/**
 * What `/api/marketplace/v1/catalog` answers with. The app reads this, so version 1 only ever
 * grows: add optional fields and new `type` values, and never rename, remove or repurpose one.
 * A change that can't follow that rule is a `v2` route beside this one.
 */

export type Catalog = {
  version: 1;
  categories: Array<{ id: CategoryId; name: string }>;
  /** Most popular first. */
  plugins: Plugin[];
};

/** One thing to install. It may bring several components, such as a server and a skill for it. */
export type Plugin = {
  /** Lowercase slug. Installs are remembered by it, so it never changes. */
  id: string;
  name: string;
  /** One sentence. */
  description: string;
  author: { name: string; url?: string };
  categories: CategoryId[];
  /** Square. */
  icon: string;
  /** Wider pictures for the plugin's own page. */
  images?: PluginImage[];
  links: {
    website: string;
    docs?: string;
    repository?: string;
  };
  components: Component[];
};

export type PluginImage = { type: "banner" | "screenshot"; src: string; alt: string };

/**
 * What a plugin installs, told apart by `type`. Only remote MCP servers exist today. Skills, agent
 * instructions and local servers become members of this union when the app can use them.
 */
export type Component = McpComponent;

export type McpComponent = {
  type: "mcp";
  /** Unique within the plugin, and as permanent as the plugin's own id. */
  id: string;
  transport: "streamable-http";
  url: string;
  /**
   * `oauth`: the server answers 401, publishes its authorization server, and lets a client
   * introduce itself (a client ID metadata document or dynamic registration) and sign in with PKCE.
   * A server that needs a client ID made by hand is a different `type`, not a flag on this one.
   */
  auth: { type: "oauth" };
};

export const categories = [
  { id: "notes", name: "Notes and documents" },
  { id: "planning", name: "Tasks and planning" },
  { id: "meetings", name: "Meetings" },
  { id: "email", name: "Email" },
  { id: "research", name: "Research" },
  { id: "design", name: "Design" },
  { id: "media", name: "Audio, video and images" },
  { id: "publishing", name: "Websites and publishing" },
  { id: "marketing", name: "Marketing and social" },
  { id: "business", name: "Sales and support" },
  { id: "finance", name: "Finance" },
  { id: "data", name: "Data and forms" },
  { id: "automation", name: "Automation" },
  { id: "development", name: "Development" },
] as const;

export type CategoryId = (typeof categories)[number]["id"];

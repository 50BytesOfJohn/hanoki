import { sql } from "drizzle-orm";
import {
  type AnySQLiteColumn,
  check,
  index,
  integer,
  primaryKey,
  sqliteTable,
  text,
  uniqueIndex,
} from "drizzle-orm/sqlite-core";
import type {
  ChatItemData,
  MarkdownItemData,
  McpToolInfo,
  TerminalItemData,
  WorkflowItemData,
  WorkspaceSettings,
} from "@shared/ipc";

type JsonObject = Record<string, unknown>;
const timestampMs = (columnName: string) =>
  integer(columnName)
    .notNull()
    .$defaultFn(() => Date.now());
const jsonObject = <T extends object = JsonObject>(columnName: string) =>
  text(columnName, { mode: "json" })
    .$type<T>()
    .notNull()
    .default(sql`'{}'`);
const jsonArray = <T extends unknown[] = unknown[]>(columnName: string) =>
  text(columnName, { mode: "json" })
    .$type<T>()
    .notNull()
    .default(sql`'[]'`);

export const workspaces = sqliteTable("workspaces", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  // Unused since avatars replaced the coloured orbs; kept so no migration discards it.
  color: text("color"),
  // Null: drawn from the name. Otherwise "image" or "preset:<id>".
  avatar: text("avatar"),
  // Names the person's own image in the workspace's assets.
  avatarImageId: text("avatar_image_id"),
  // The person's own order, from 0. Ties, from before workspaces could be moved, go by id.
  position: integer("position").notNull().default(0),
  // JSON object stored as TEXT in SQLite (parsed by app code).
  settings: jsonObject<WorkspaceSettings>("settings"),
  data: jsonObject("data"),
  metadata: jsonObject("metadata"),
  extensions: jsonObject("extensions"),
  createdAt: timestampMs("created_at"),
  updatedAt: timestampMs("updated_at"),
});

export const folders = sqliteTable(
  "folders",
  {
    id: text("id").primaryKey(),
    workspaceId: text("workspace_id")
      .notNull()
      .references(() => workspaces.id, { onDelete: "cascade" }),
    parentId: text("parent_id").references((): AnySQLiteColumn => folders.id, {
      onDelete: "set null",
    }),
    name: text("name").notNull(),
    data: jsonObject("data"),
    metadata: jsonObject("metadata"),
    extensions: jsonObject("extensions"),
    createdAt: timestampMs("created_at"),
    updatedAt: timestampMs("updated_at"),
  },
  (table) => [
    index("folders_workspace_id_idx").on(table.workspaceId),
    index("folders_parent_id_idx").on(table.parentId),
  ],
);

export const items = sqliteTable(
  "items",
  {
    id: text("id").primaryKey(),
    workspaceId: text("workspace_id")
      .notNull()
      .references(() => workspaces.id, { onDelete: "cascade" }),
    folderId: text("folder_id").references(() => folders.id, {
      onDelete: "set null",
    }),
    type: text("type").$type<"chat" | "terminal" | "markdown" | "workflow">().notNull(),
    title: text("title").notNull(),
    data: jsonObject<ChatItemData | TerminalItemData | MarkdownItemData | WorkflowItemData>("data"),
    metadata: jsonObject("metadata"),
    extensions: jsonObject("extensions"),
    createdAt: timestampMs("created_at"),
    updatedAt: timestampMs("updated_at"),
  },
  (table) => [
    check("items_type_check", sql`${table.type} in ('chat', 'terminal', 'markdown', 'workflow')`),
    index("items_workspace_id_idx").on(table.workspaceId),
    index("items_folder_id_idx").on(table.folderId),
    index("items_type_idx").on(table.type),
  ],
);

export const messages = sqliteTable(
  "messages",
  {
    id: text("id").primaryKey(),
    chatId: text("item_id")
      .notNull()
      .references(() => items.id, { onDelete: "cascade" }),
    parentId: text("parent_id").references((): AnySQLiteColumn => messages.id, {
      onDelete: "set null",
    }),
    role: text("role").notNull(),
    parts: jsonArray("parts"),
    data: jsonObject("data"),
    metadata: jsonObject("metadata"),
    extensions: jsonObject("extensions"),
    createdAt: timestampMs("created_at"),
    updatedAt: timestampMs("updated_at"),
  },
  (table) => [
    index("messages_item_id_idx").on(table.chatId),
    index("messages_parent_id_idx").on(table.parentId),
    index("messages_created_at_idx").on(table.createdAt),
  ],
);

/**
 * What text search can find: a row for each message and note, newest last. The words themselves
 * are in `search_texts_fts`, an FTS5 table with the same row ids that Drizzle can't describe.
 *
 * Triggers on `messages` and `items` keep both up to date. SQLite drops a table's triggers with
 * the table, so a migration that rebuilds either one has to create them again (0005_search_texts).
 */
export const searchTexts = sqliteTable(
  "search_texts",
  {
    id: integer("id").primaryKey(),
    itemId: text("item_id")
      .notNull()
      .references(() => items.id, { onDelete: "cascade" }),
    // Null for a note: its text is the item's.
    messageId: text("message_id").references(() => messages.id, { onDelete: "cascade" }),
  },
  (table) => [
    index("search_texts_item_id_idx").on(table.itemId),
    uniqueIndex("search_texts_message_id_idx").on(table.messageId),
  ],
);

export const assets = sqliteTable(
  "assets",
  {
    id: text("id").primaryKey(),
    // Explicit workspace scope is required because files live in per-workspace asset directories.
    workspaceId: text("workspace_id")
      .notNull()
      .references(() => workspaces.id, { onDelete: "cascade" }),
    chatId: text("item_id").references(() => items.id, {
      onDelete: "set null",
    }),
    messageId: text("message_id").references(() => messages.id, {
      onDelete: "set null",
    }),
    kind: text("kind").notNull(),
    mimeType: text("mime_type").notNull(),
    // Path relative to the workspace asset directory identified by `workspace_id`.
    relativePath: text("relative_path").notNull(),
    sizeBytes: integer("size_bytes"),
    width: integer("width"),
    height: integer("height"),
    durationMs: integer("duration_ms"),
    data: jsonObject("data"),
    metadata: jsonObject("metadata"),
    extensions: jsonObject("extensions"),
    createdAt: timestampMs("created_at"),
  },
  (table) => [
    index("assets_workspace_id_idx").on(table.workspaceId),
    index("assets_item_id_idx").on(table.chatId),
    index("assets_message_id_idx").on(table.messageId),
  ],
);

/**
 * Provider profiles — app-global rows shared across workspaces.
 *
 * `catalogId` references the internal provider definition from the app catalog
 * (e.g. "openrouter"). The catalog handles mapping to the appropriate AI SDK.
 *
 * `baseUrl` is optional; used for self-hosted / custom-endpoint providers
 * (e.g. Ollama at http://localhost:11434).
 *
 * `config` holds provider-specific config as JSON, including encrypted secret
 * values for fields marked as `secret` in the provider catalog.
 *
 * Workspace-specific enable/disable state lives in `workspace_provider_overrides`.
 */
export const providers = sqliteTable(
  "providers",
  {
    id: text("id").primaryKey(),
    // Human-readable label chosen by the user (e.g. "My OpenRouter account").
    displayName: text("display_name").notNull(),
    // References a ProviderId from the app's provider catalog.
    catalogId: text("catalog_id").notNull(),
    // Optional base URL override (Ollama, LM Studio, custom OpenAI-compatible).
    baseUrl: text("base_url"),
    // Arbitrary provider-specific config stored as JSON (including encrypted secret wrappers).
    config: jsonObject("config"),
    data: jsonObject("data"),
    // Operational provider metadata (non-config), such as model sync diagnostics.
    metadata: jsonObject("metadata"),
    extensions: jsonObject("extensions"),
    // Background model sync status for this provider profile.
    modelsSyncStatus: text("models_sync_status").notNull().default("idle"),
    createdAt: timestampMs("created_at"),
    updatedAt: timestampMs("updated_at"),
  },
  (table) => [index("providers_catalog_id_idx").on(table.catalogId)],
);

export const models = sqliteTable(
  "models",
  {
    // App-wide unique model reference ID (used everywhere in our app).
    id: text("id").primaryKey(),
    // FK to the provider profile that owns this model entry.
    providerId: text("provider_id")
      .notNull()
      .references(() => providers.id, { onDelete: "cascade" }),
    // Provider-native model identifier used in API calls (e.g. "gpt-4o", "claude-3-5-sonnet-20241022").
    providerModelId: text("provider_model_id").notNull(),
    // Internal cross-provider identity for grouping semantically equivalent models.
    canonicalModelId: text("canonical_model_id").notNull(),
    displayName: text("display_name"),
    // App-wide enable/disable flag for this model.
    isEnabled: integer("is_enabled", { mode: "boolean" }).notNull().default(true),
    // When the model was pinned to the top of the picker; null when it is not pinned.
    pinnedAt: integer("pinned_at"),
    // Thinking effort last chosen for this model, restored when it is picked again.
    // "default" records an explicit provider default; null means never chosen.
    reasoningEffort: text("reasoning_effort"),
    // Workspace-specific enable/disable state lives in `workspace_model_overrides`.
    data: jsonObject("data"),
    metadata: jsonObject("metadata"),
    extensions: jsonObject("extensions"),
    lifecycleStatus: text("lifecycle_status").notNull().default("active"),
    createdAt: timestampMs("created_at"),
    updatedAt: timestampMs("updated_at"),
  },
  (table) => [
    uniqueIndex("models_provider_model_unique").on(table.providerId, table.providerModelId),
    index("models_canonical_model_id_idx").on(table.canonicalModelId),
    index("models_provider_id_idx").on(table.providerId),
  ],
);

/** Model + effort pairs sent with a chat request, newest first in the picker. */
export const modelUsage = sqliteTable(
  "model_usage",
  {
    modelId: text("model_id")
      .notNull()
      .references(() => models.id, { onDelete: "cascade" }),
    // "" stands for the provider default so the pair can be part of the key.
    reasoningEffort: text("reasoning_effort").notNull().default(""),
    usedAt: timestampMs("used_at"),
  },
  (table) => [
    primaryKey({ columns: [table.modelId, table.reasoningEffort] }),
    index("model_usage_used_at_idx").on(table.usedAt),
  ],
);

/** MCP servers the user added, app-global like providers. Each chat chooses which ones it uses. */
export const mcpServers = sqliteTable("mcp_servers", {
  id: text("id").primaryKey(),
  displayName: text("display_name").notNull(),
  url: text("url").notNull(),
  // Starts the names models call this server's tools by. Kept when the server is renamed, so
  // earlier calls and "Allow for this chat" still match.
  toolPrefix: text("tool_prefix").notNull(),
  // OAuth client and tokens under `oauth`, as an encrypted secret wrapper like a provider's key.
  config: jsonObject("config"),
  needsSignIn: integer("needs_sign_in", { mode: "boolean" }).notNull().default(false),
  // As last reported by the server, for display.
  tools: jsonArray<McpToolInfo[]>("tools"),
  // Ids from the marketplace catalog, both null for a server added by its address.
  marketplacePluginId: text("marketplace_plugin_id"),
  marketplaceComponentId: text("marketplace_component_id"),
  createdAt: timestampMs("created_at"),
  updatedAt: timestampMs("updated_at"),
});

export const workspaceProviderOverrides = sqliteTable(
  "workspace_provider_overrides",
  {
    workspaceId: text("workspace_id")
      .notNull()
      .references(() => workspaces.id, { onDelete: "cascade" }),
    providerId: text("provider_id")
      .notNull()
      .references(() => providers.id, { onDelete: "cascade" }),
    isEnabled: integer("is_enabled", { mode: "boolean" }).notNull(),
    data: jsonObject("data"),
    metadata: jsonObject("metadata"),
    extensions: jsonObject("extensions"),
    createdAt: timestampMs("created_at"),
    updatedAt: timestampMs("updated_at"),
  },
  (table) => [
    primaryKey({
      columns: [table.workspaceId, table.providerId],
    }),
  ],
);

export const noteLinks = sqliteTable(
  "note_links",
  {
    workspaceId: text("workspace_id")
      .notNull()
      .references(() => workspaces.id, { onDelete: "cascade" }),
    fromItemId: text("from_item_id")
      .notNull()
      .references(() => items.id, { onDelete: "cascade" }),
    toItemId: text("to_item_id").references(() => items.id, { onDelete: "set null" }),
    targetText: text("target_text").notNull(),
    alias: text("alias").notNull().default(""),
  },
  (table) => [
    primaryKey({ columns: [table.fromItemId, table.targetText, table.alias] }),
    index("note_links_to_item_id_idx").on(table.toItemId),
    index("note_links_workspace_to_idx").on(table.workspaceId, table.toItemId),
    index("note_links_from_item_id_idx").on(table.fromItemId),
  ],
);

export const workspaceModelOverrides = sqliteTable(
  "workspace_model_overrides",
  {
    workspaceId: text("workspace_id")
      .notNull()
      .references(() => workspaces.id, { onDelete: "cascade" }),
    modelId: text("model_id")
      .notNull()
      .references(() => models.id, { onDelete: "cascade" }),
    isEnabled: integer("is_enabled", { mode: "boolean" }).notNull(),
    data: jsonObject("data"),
    metadata: jsonObject("metadata"),
    extensions: jsonObject("extensions"),
    createdAt: timestampMs("created_at"),
    updatedAt: timestampMs("updated_at"),
  },
  (table) => [
    primaryKey({
      columns: [table.workspaceId, table.modelId],
    }),
  ],
);

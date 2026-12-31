import { IPC_CHANNELS, type MarketplaceCatalogInfo, type McpServerInfo } from "@shared/ipc";
import type { MarketplaceSource } from "@shared/marketplace/catalog";
import type { IpcHandlerContext } from "../core/context";
import { AppError } from "../core/errors";
import { registerInvokeHandler } from "../core/register-invoke-handler";

function parseNoArgs(args: unknown[]): [] {
  if (args.length !== 0) throw AppError.badRequest("Expected no arguments.");
  return [];
}

function parseSourceArg(args: unknown[]): [MarketplaceSource] {
  const source = args[0] as Partial<Record<keyof MarketplaceSource, unknown>> | null | undefined;
  if (
    args.length !== 1 ||
    typeof source?.pluginId !== "string" ||
    typeof source.componentId !== "string"
  ) {
    throw AppError.badRequest("Expected a plugin and one of its components.");
  }
  return [{ pluginId: source.pluginId, componentId: source.componentId }];
}

export function registerMarketplaceIpcModule(
  context: IpcHandlerContext,
  registeredChannels: Set<string>,
): void {
  registerInvokeHandler<[], MarketplaceCatalogInfo | null>(context, registeredChannels, {
    channel: IPC_CHANNELS.marketplace.getSavedCatalog,
    parseArgs: parseNoArgs,
    handler: ({ services }) => services.marketplace.getSavedCatalog(),
  });

  registerInvokeHandler<[], MarketplaceCatalogInfo>(context, registeredChannels, {
    channel: IPC_CHANNELS.marketplace.getCatalog,
    parseArgs: parseNoArgs,
    handler: ({ services }) => services.marketplace.getCatalog(),
  });

  registerInvokeHandler<[MarketplaceSource], McpServerInfo>(context, registeredChannels, {
    channel: IPC_CHANNELS.marketplace.addServer,
    parseArgs: parseSourceArg,
    handler: ({ services }, _event, source) => services.marketplace.addServer(source),
  });
}

import { IPC_CHANNELS, type IpcApi } from "@shared/ipc";
import { invokeIpc } from "../invoke";

type MarketplaceApi = Pick<
  IpcApi,
  "getSavedMarketplaceCatalog" | "getMarketplaceCatalog" | "addMarketplaceServer"
>;

export function createMarketplaceApi(): MarketplaceApi {
  return {
    getSavedMarketplaceCatalog: () => invokeIpc(IPC_CHANNELS.marketplace.getSavedCatalog),
    getMarketplaceCatalog: () => invokeIpc(IPC_CHANNELS.marketplace.getCatalog),
    addMarketplaceServer: (source) => invokeIpc(IPC_CHANNELS.marketplace.addServer, source),
  };
}

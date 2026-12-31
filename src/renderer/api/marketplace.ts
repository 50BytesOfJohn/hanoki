import type { MarketplaceSource } from "@shared/marketplace/catalog";
import "../lib/electron-api";

export const marketplaceApi = {
  getSavedCatalog() {
    return window.electronAPI.getSavedMarketplaceCatalog();
  },
  getCatalog() {
    return window.electronAPI.getMarketplaceCatalog();
  },
  addServer(source: MarketplaceSource) {
    return window.electronAPI.addMarketplaceServer(source);
  },
};

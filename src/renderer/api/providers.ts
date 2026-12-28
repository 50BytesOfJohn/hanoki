import "../lib/electron-api";
import type {
  ProviderCredentialTestInput,
  RenameProviderInput,
  SaveProviderInput,
  UpdateModelInput,
  UpdateProviderSecretsInput,
} from "@shared/ipc";

export const providerApi = {
  list() {
    return window.electronAPI.listProviders();
  },
  listModels(providerId: string) {
    return window.electronAPI.listProviderModels(providerId);
  },
  syncModels(providerId: string) {
    return window.electronAPI.syncProviderModels(providerId);
  },
  testCredentials(input: ProviderCredentialTestInput) {
    return window.electronAPI.testProviderCredentials(input);
  },
  saveProvider(input: SaveProviderInput) {
    return window.electronAPI.saveProvider(input);
  },
  rename(input: RenameProviderInput) {
    return window.electronAPI.renameProvider(input);
  },
  updateSecrets(input: UpdateProviderSecretsInput) {
    return window.electronAPI.updateProviderSecrets(input);
  },
  delete(providerId: string) {
    return window.electronAPI.deleteProvider(providerId);
  },
  getBalance(providerId: string) {
    return window.electronAPI.getProviderBalance(providerId);
  },
  updateModel(modelId: string, input: UpdateModelInput) {
    return window.electronAPI.updateModel(modelId, input);
  },
};

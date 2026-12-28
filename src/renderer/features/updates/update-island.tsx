import { CircleArrowUp02Icon } from "@hugeicons/core-free-icons";
import { Button } from "@hanoki/ui/components/button";
import { Island } from "@hanoki/ui/components/island";
import { Spinner } from "@hanoki/ui/components/spinner";

import { updatesApi } from "@/api/updates";
import { useSettingsNavigation } from "@/features/settings/settings-address";
import { selectUpdate, useSystemStore } from "@/stores/system-store";

/** Left rail, above settings: an update on its way, then the restart that installs it. */
export function UpdateIsland() {
  const update = useSystemStore(selectUpdate);
  const { open: openSettings } = useSettingsNavigation();

  if (update.status === "downloading") {
    // The ring has no amount: Electron's autoUpdater doesn't report download progress.
    return (
      <Island>
        <Button square label="Downloading update…" onClick={() => openSettings("general")}>
          <Spinner />
        </Button>
      </Island>
    );
  }

  if (update.status === "ready") {
    return (
      <Island>
        <Button
          icon={CircleArrowUp02Icon}
          label={`Restart to update to ${update.readyVersion ?? "the new version"}`}
          onClick={() => updatesApi.install()}
        />
      </Island>
    );
  }

  return null;
}

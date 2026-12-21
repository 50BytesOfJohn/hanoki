import { Button } from "@hanoki/ui/components/button";
import { SettingsHeader } from "@hanoki/ui/components/settings";
import { useSettingsNavigation } from "./settings-address";

/** An address that points at something no longer there: a removed provider or workspace. */
export function SectionNotFound({ what }: { what: string }) {
  const { go } = useSettingsNavigation();
  return (
    <SettingsHeader
      title="Not here any more"
      description={`${what} was removed, or the link is out of date.`}
      actions={<Button onClick={() => go("general")}>Go to General</Button>}
    />
  );
}

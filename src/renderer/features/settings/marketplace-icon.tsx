import * as React from "react";
import { McpServerIcon } from "@hugeicons/core-free-icons";
import type { McpServerInfo } from "@shared/ipc";

import { Icon } from "@hanoki/ui/components/icon";
import { useMarketplace } from "./use-marketplace";

/** Fills its place. Decorative: the name is always beside it. */
export function PluginIcon({ src }: { src: string | undefined }) {
  const [failedSrc, setFailedSrc] = React.useState<string | null>(null);
  if (!src || src === failedSrc) return <Icon icon={McpServerIcon} size={16} />;
  return (
    <img
      src={src}
      alt=""
      loading="lazy"
      decoding="async"
      draggable={false}
      onError={() => setFailedSrc(src)}
    />
  );
}

/** A server's own picture when it came from the marketplace, else the icon for any server. */
export function ServerIcon({ server }: { server: McpServerInfo }) {
  return server.marketplace ? (
    <ListedServerIcon pluginId={server.marketplace.pluginId} />
  ) : (
    <Icon icon={McpServerIcon} size={16} />
  );
}

function ListedServerIcon({ pluginId }: { pluginId: string }) {
  const { catalog } = useMarketplace({ isOnline: false });
  return <PluginIcon src={catalog?.plugins.find(({ id }) => id === pluginId)?.icon} />;
}

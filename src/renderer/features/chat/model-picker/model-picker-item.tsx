import * as React from "react";
import { PinIcon } from "@hugeicons/core-free-icons";
import { getModelName } from "@shared/models/model-name";
import type { ProviderInfo } from "@shared/ipc";
import { formatReasoningEffort, type ReasoningEffort } from "@shared/models/reasoning";

import { Button } from "@hanoki/ui/components/button";
import { CommandItem } from "@hanoki/ui/components/command";
import { Icon } from "@hanoki/ui/components/icon";
import { Spacer } from "@hanoki/ui/components/stack";
import { cn } from "cn";

import { isModelPinned, type ModelPickerRow } from "./model-picker-data";
import { ModelIcon } from "./model-picker-parts";
import type { ModelPickerView } from "./model-picker-store";

interface ModelPickerItemProps {
  row: ModelPickerRow;
  provider: ProviderInfo | undefined;
  view: ModelPickerView;
  effort: ReasoningEffort | null;
  /** The model in use. */
  current: boolean;
  /** Say which provider it comes from; noise when the list is one provider's. */
  namesProvider: boolean;
  /** Mark a pinned model; noise in the Pinned section. */
  marksPin: boolean;
  /** The keys that pick it, in the Pinned section. */
  shortcut: string | undefined;
  onOpenThinking: (row: ModelPickerRow) => void;
}

// Memoized: moving the highlight re-renders the list on every arrow key.
export const ModelPickerItem = React.memo(function ModelPickerItem({
  row,
  provider,
  view,
  effort,
  current,
  namesProvider,
  marksPin,
  shortcut,
  onOpenThinking,
}: ModelPickerItemProps) {
  const { model } = row;
  const providerName = namesProvider ? provider?.displayName : undefined;
  const context = formatContext(model.contextLength);
  const isGrid = view === "grid";
  const icon = <ModelIcon model={model} provider={provider} />;
  const thinking =
    (model.reasoningEfforts?.length ?? 0) > 0 ? (
      <ThinkingWord row={row} effort={effort} onOpen={onOpenThinking} />
    ) : null;
  const end = (
    <span className={cn("flex shrink-0 justify-end text-hk-label text-hk-muted", !isGrid && "w-6")}>
      {shortcut ??
        (marksPin && isModelPinned(model) ? (
          <Icon icon={PinIcon} size={12} className="text-hk-accent" label="Pinned" />
        ) : null)}
    </span>
  );

  if (isGrid) {
    return (
      <CommandItem value={row.key} size="tile" current={current} data-row-key={row.key}>
        <span className="mb-1.5 flex h-4.5 items-center justify-between">
          {icon}
          {end}
        </span>
        <span className="truncate">{getModelName(model)}</span>
        <span className="flex min-w-0 items-center justify-between gap-1.5 text-hk-label text-hk-muted">
          <span className="truncate">{providerName ?? context}</span>
          {thinking}
        </span>
      </CommandItem>
    );
  }

  const hasDetails = view === "details";
  const details = [providerName, context].filter(Boolean).join(" · ");
  return (
    <CommandItem
      value={row.key}
      size={hasDetails ? "l" : "m"}
      mark="ground"
      current={current}
      data-row-key={row.key}
    >
      {icon}
      {hasDetails ? (
        <span className="flex min-w-0 flex-col">
          <span className="truncate">{getModelName(model)}</span>
          {details ? <span className="truncate text-hk-label text-hk-muted">{details}</span> : null}
        </span>
      ) : (
        <span className="flex min-w-0 items-baseline gap-2.5">
          <span className="truncate">{getModelName(model)}</span>
          {providerName ? (
            <span className="truncate text-hk-label text-hk-muted">{providerName}</span>
          ) : null}
        </span>
      )}
      <Spacer />
      {thinking}
      {end}
    </CommandItem>
  );
});

/**
 * The level at a row's end: a word that opens every level beside the picker. Default says nothing
 * about the model, so it shows only on the row under the pointer or the highlight.
 */
function ThinkingWord({
  row,
  effort,
  onOpen,
}: {
  row: ModelPickerRow;
  effort: ReasoningEffort | null;
  onOpen: (row: ModelPickerRow) => void;
}) {
  return (
    <Button
      variant="quiet"
      size="xs"
      data-thinking={row.key}
      aria-haspopup="menu"
      aria-label={`Thinking: ${formatReasoningEffort(effort)}`}
      tabIndex={-1}
      className={cn(
        effort === null &&
          "opacity-0 in-data-highlighted:opacity-100 in-[[data-row-key]:hover]:opacity-100",
      )}
      onPointerDown={(event) => event.stopPropagation()}
      onMouseDown={(event) => event.preventDefault()}
      onClick={(event) => {
        event.preventDefault();
        event.stopPropagation();
        onOpen(row);
      }}
    >
      {formatReasoningEffort(effort)}
    </Button>
  );
}

function formatContext(tokens: number | null | undefined) {
  if (!tokens) return null;
  const size =
    tokens >= 1_000_000
      ? `${Number((tokens / 1_000_000).toFixed(1))}M`
      : `${Math.round(tokens / 1000)}K`;
  return `${size} context`;
}

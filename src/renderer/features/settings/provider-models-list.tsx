import * as React from "react";
import {
  Brain02Icon,
  CodeIcon,
  Database01Icon,
  Image02Icon,
  Pdf01Icon,
  Video01Icon,
  VolumeHighIcon,
  Wrench01Icon,
} from "@hugeicons/core-free-icons";
import type { IconSvgElement } from "@hugeicons/react";
import { useVirtualizer } from "@tanstack/react-virtual";
import type { ProviderModelInfo } from "@shared/ipc";
import { getModelName } from "@shared/models/model-name";
import {
  getModelDetails,
  type ModelCapability,
  type ModelDetails,
} from "@shared/models/model-details";

import { Icon } from "@hanoki/ui/components/icon";
import { Switch } from "@hanoki/ui/components/switch";
import { Hint } from "@hanoki/ui/components/tooltip";
import { BrandIcon } from "@/lib/provider-icons/brand-icon";
import { cn } from "cn";
import { SettingsScrollContext } from "./settings-scroll";

export interface DecoratedModel {
  model: ProviderModelInfo;
  details: ModelDetails;
  name: string;
}

/** Rough row height, refined per row by `measureElement` once it mounts. */
const ESTIMATED_ROW_HEIGHT_PX = 96;

export function decorateModel(
  model: ProviderModelInfo,
  fallbackCreator: string | null,
): DecoratedModel {
  return {
    model,
    details: getModelDetails(model.metadata, model.providerModelId, fallbackCreator),
    name: getModelName(model),
  };
}

/** Every model a provider offers, virtualised against the settings page's own scroll. */
export function ProviderModelsList({
  models,
  areSwitchesDisabled = false,
  onModelEnabledChange,
}: {
  models: DecoratedModel[];
  areSwitchesDisabled?: boolean;
  onModelEnabledChange?: (modelId: string, isEnabled: boolean) => void;
}) {
  const scrollRef = React.useContext(SettingsScrollContext);
  const listRef = React.useRef<HTMLDivElement>(null);
  const [scrollMargin, setScrollMargin] = React.useState(0);

  React.useLayoutEffect(() => {
    const scroller = scrollRef.current;
    const list = listRef.current;
    if (!scroller || !list) return;
    const margin =
      list.getBoundingClientRect().top - scroller.getBoundingClientRect().top + scroller.scrollTop;
    if (Math.abs(margin - scrollMargin) > 0.5) setScrollMargin(margin);
  });

  const virtualizer = useVirtualizer({
    count: models.length,
    getScrollElement: () => scrollRef.current,
    estimateSize: () => ESTIMATED_ROW_HEIGHT_PX,
    overscan: 6,
    scrollMargin,
    getItemKey: React.useCallback((index: number) => models[index].model.id, [models]),
  });

  return (
    <div ref={listRef} className="relative w-full" style={{ height: virtualizer.getTotalSize() }}>
      {virtualizer.getVirtualItems().map((item) => (
        <div
          key={item.key}
          data-index={item.index}
          ref={virtualizer.measureElement}
          className="absolute inset-x-0 top-0"
          style={{ transform: `translateY(${item.start - scrollMargin}px)` }}
        >
          <ProviderModelCard
            entry={models[item.index]}
            isSwitchDisabled={areSwitchesDisabled}
            onEnabledChange={onModelEnabledChange}
          />
        </div>
      ))}
    </div>
  );
}

/** One model: a settings row with its maker's mark, what it can take, its facts and a switch. */
export function ProviderModelCard({
  entry,
  isSwitchDisabled = false,
  onEnabledChange,
}: {
  entry: DecoratedModel;
  isSwitchDisabled?: boolean;
  onEnabledChange?: (modelId: string, isEnabled: boolean) => void;
}) {
  const { model, details, name } = entry;
  const facts = buildFacts(details);
  // A model that is off dims its mark and capabilities, never its text: you read it to decide.
  const isOff = !model.isEnabled;

  return (
    <div data-slot="settings-row" className="flex gap-3 py-3">
      <BrandIcon
        creator={details.creator}
        fallbackLabel={name}
        className={cn("mt-0.5 size-5 shrink-0", isOff && "opacity-35")}
      />
      <div className="min-w-0 flex-1">
        <div className="flex min-w-0 items-center gap-8">
          <div className="min-w-0 flex-1">
            <div className="flex min-w-0 items-baseline gap-2 leading-5">
              <span className="truncate text-hk-ink">{name}</span>
              {details.isFree ? <span className="text-hk-label text-hk-success">Free</span> : null}
              {model.status !== "active" ? (
                <span
                  className={cn(
                    "text-hk-label",
                    model.status === "removed" ? "text-hk-danger" : "text-hk-muted",
                  )}
                >
                  {model.status === "removed" ? "Removed" : "Being retired"}
                </span>
              ) : null}
            </div>
            <p className="truncate font-hk-mono text-[11.5px] leading-4 text-hk-muted">
              {model.providerModelId}
            </p>
          </div>
          <div className="flex shrink-0 items-center gap-2.5">
            {details.capabilities.map((capability) => (
              <Capability key={capability} capability={capability} isDimmed={isOff} />
            ))}
            <Switch
              className="ms-1.5"
              aria-label={`Use ${name}`}
              disabled={isSwitchDisabled}
              checked={model.isEnabled}
              onCheckedChange={(checked) => onEnabledChange?.(model.id, checked)}
            />
          </div>
        </div>
        {details.description ? (
          <p className="mt-1.5 line-clamp-2 text-hk-label leading-[17px] text-hk-muted">
            {details.description}
          </p>
        ) : null}
        {facts.length > 0 ? (
          <p className="mt-1 flex flex-wrap gap-x-1.5 text-hk-label leading-[17px] text-hk-muted tabular-nums">
            {facts.map((fact, index) => (
              <React.Fragment key={fact}>
                {index > 0 ? <span aria-hidden="true">·</span> : null}
                <span>{fact}</span>
              </React.Fragment>
            ))}
          </p>
        ) : null}
      </div>
    </div>
  );
}

const CAPABILITIES = {
  reasoning: { icon: Brain02Icon, label: "Thinks before it answers" },
  tools: { icon: Wrench01Icon, label: "Uses tools" },
  vision: { icon: Image02Icon, label: "Reads pictures" },
  audio: { icon: VolumeHighIcon, label: "Listens to audio" },
  video: { icon: Video01Icon, label: "Watches video" },
  pdf: { icon: Pdf01Icon, label: "Reads PDFs" },
  structured: { icon: CodeIcon, label: "Structured output" },
  caching: { icon: Database01Icon, label: "Prompt caching" },
} satisfies Record<ModelCapability, { icon: IconSvgElement; label: string }>;

function Capability({ capability, isDimmed }: { capability: ModelCapability; isDimmed: boolean }) {
  const { icon, label } = CAPABILITIES[capability];
  return (
    <Hint label={label}>
      <span
        role="img"
        aria-label={label}
        className={cn("flex text-hk-muted", isDimmed && "opacity-45")}
      >
        <Icon icon={icon} size={14} />
      </span>
    </Hint>
  );
}

/** The one-line “by x · date · context · price” strip, skipping anything unknown. */
function buildFacts(details: ModelDetails): string[] {
  const facts: string[] = [];
  if (details.creator) facts.push(`by ${details.creator}`);
  if (details.releasedAt !== null) facts.push(formatDate(details.releasedAt));
  if (details.contextLength !== null) facts.push(`${formatCompact(details.contextLength)} context`);
  if (details.maxOutputTokens !== null) {
    facts.push(`${formatCompact(details.maxOutputTokens)} max output`);
  }
  if (details.pricing) {
    const { input, output, cachedInput } = details.pricing;
    if (input !== null) facts.push(`${formatPrice(input)} input`);
    if (output !== null) facts.push(`${formatPrice(output)} output`);
    if (cachedInput !== null) facts.push(`${formatPrice(cachedInput)} cached`);
  }
  if (details.parameterSize) facts.push(`${details.parameterSize} params`);
  if (details.quantization) facts.push(details.quantization);
  if (details.fileSizeBytes !== null) facts.push(formatBytes(details.fileSizeBytes));
  return facts;
}

const dateFormatter = new Intl.DateTimeFormat(undefined, {
  year: "numeric",
  month: "short",
  day: "numeric",
});

function formatDate(epochMs: number): string {
  return dateFormatter.format(new Date(epochMs));
}

function formatCompact(tokens: number): string {
  if (tokens >= 1_000_000) return `${trimZeros((tokens / 1_000_000).toFixed(2))}M`;
  if (tokens >= 1_000) return `${Math.round(tokens / 1_000)}K`;
  return String(tokens);
}

function formatPrice(usdPerMillionTokens: number): string {
  return `$${trimZeros(usdPerMillionTokens.toFixed(4))}/M`;
}

function formatBytes(bytes: number): string {
  return `${trimZeros((bytes / 1_000_000_000).toFixed(2))} GB`;
}

function trimZeros(value: string): string {
  return value.includes(".") ? value.replace(/\.?0+$/, "") : value;
}

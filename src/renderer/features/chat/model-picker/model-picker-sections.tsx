import type { ComponentProps, ReactNode } from "react";
import {
  Clock01Icon,
  DashboardSquare01Icon,
  LibraryIcon,
  PinIcon,
  LayoutAlignLeftIcon,
} from "@hugeicons/core-free-icons";

import { Button } from "@hanoki/ui/components/button";
import { Icon } from "@hanoki/ui/components/icon";
import { Row, RowEnd, RowIcon, RowLabel } from "@hanoki/ui/components/row";
import { getProviderIconById } from "@/lib/provider-icons";
import { cn } from "cn";

import type { ModelPickerSection } from "./model-picker-data";
import { useModelPickerPreferences } from "./model-picker-store";

const SECTION_ICONS = { all: DashboardSquare01Icon, pinned: PinIcon, recent: Clock01Icon };

/** Centres a 16 px icon in the folded 34 px column, so folding takes the names and moves nothing. */
const ICON_INSET = 9;

/** The picker's left column: the sections, then Manage models at its foot. */
export function ModelPickerSections({
  sections,
  activeId,
  matches,
  isFolded,
  onShow,
  onOpenLibrary,
}: {
  sections: readonly ModelPickerSection[];
  activeId: string | null;
  /** How many models a search found in each section; null when not searching. */
  matches: ReadonlyMap<string, number> | null;
  isFolded: boolean;
  onShow: (section: ModelPickerSection) => void;
  onOpenLibrary: () => void;
}) {
  const groups = [
    sections.filter((section) => section.kind !== "provider"),
    sections.filter((section) => section.kind === "provider"),
  ].filter((group) => group.length > 0);

  return (
    <nav aria-label="Sections" className="flex min-h-0 flex-col gap-2.5">
      <div className="flex min-h-0 flex-1 flex-col gap-2.5 overflow-y-auto">
        {groups.map((group) => (
          <div key={group[0]?.id} className="flex flex-col gap-px">
            {group.map((section) => {
              const count = matches?.get(section.id);
              return (
                <ColumnRow
                  key={section.id}
                  icon={<SectionIcon section={section} />}
                  label={section.label}
                  end={count}
                  isFolded={isFolded}
                  selected={section.id === activeId}
                  aria-pressed={section.id === activeId}
                  className={count === 0 ? "opacity-45" : undefined}
                  onClick={() => onShow(section)}
                />
              );
            })}
          </div>
        ))}
      </div>
      <ColumnRow
        icon={<Icon icon={LibraryIcon} size={15} />}
        label="Manage models"
        isFolded={isFolded}
        onClick={onOpenLibrary}
      />
    </nav>
  );
}

/** Folds the column to its logos. It sits under the column, in the same place either way. */
export function ModelPickerFoldButton() {
  const isFolded = useModelPickerPreferences((state) => state.isFolded);
  const setIsFolded = useModelPickerPreferences((state) => state.setIsFolded);
  return (
    <Button
      icon={LayoutAlignLeftIcon}
      label={isFolded ? "Show names" : "Hide names"}
      className="ms-0.75 self-center"
      // Keep the caret in the search field.
      onMouseDown={(event) => event.preventDefault()}
      onClick={() => setIsFolded(!isFolded)}
    />
  );
}

function ColumnRow({
  icon,
  label,
  end,
  isFolded,
  selected,
  className,
  ...props
}: Omit<ComponentProps<"button">, "children"> & {
  icon: ReactNode;
  label: string;
  end?: ReactNode;
  isFolded: boolean;
  selected?: boolean;
}) {
  return (
    <Row
      render={
        <button
          type="button"
          aria-label={isFolded ? label : undefined}
          title={isFolded ? label : undefined}
          // Keep the caret in the search field.
          onMouseDown={(event) => event.preventDefault()}
          {...props}
        />
      }
      selected={selected}
      style={{ paddingInlineStart: ICON_INSET }}
      className={cn("mx-0 h-7 w-full shrink-0", className)}
    >
      <RowIcon>{icon}</RowIcon>
      {isFolded ? null : (
        <>
          <RowLabel>{label}</RowLabel>
          {end === undefined ? null : <RowEnd className="pe-1.5">{end}</RowEnd>}
        </>
      )}
    </Row>
  );
}

function SectionIcon({ section }: { section: ModelPickerSection }) {
  if (section.kind !== "provider") {
    return <Icon icon={SECTION_ICONS[section.kind]} size={15} />;
  }
  if (!section.provider) return null;
  const ProviderIcon = getProviderIconById(section.provider.catalogId);
  return <ProviderIcon className="size-4" />;
}

// Settings parts (DECISIONS.md, Settings round 1): the navigation's header and group labels, and a
// section's page: an 800 px column with its title, open groups with a muted heading, and rows with
// the title and description at the left and the control at the right.
// <SettingsPage>
//   <SettingsHeader title="General" description="Preferences that apply across every workspace." />
//   <SettingsGroup title="Composer">
//     <SettingsRow title="Send with" description="⇧↵ always starts a new line." control={<Select …/>} />
//   </SettingsGroup>
// </SettingsPage>
// Search: wrap sections in <SettingsSearch query section="General">. Rows that don't match the
// query render nothing, a group with no rows hides, headings read “General › Composer”, and the
// matching words are marked.
import {
  Alert02Icon,
  ArrowRight01Icon,
  InformationCircleIcon,
  Tick02Icon,
} from "@hugeicons/core-free-icons";
import { createContext, useContext, type ComponentProps, type ReactNode } from "react";

import { cn } from "../lib/cn";
import { Icon } from "./icon";

type SearchState = { query: string; section?: string };

const SearchContext = createContext<SearchState>({ query: "" });
// Inside a row, a message belongs to it; loose notes stay out of search results.
const InRowContext = createContext(false);

function SettingsSearch({
  query,
  section,
  children,
}: {
  query: string;
  section?: string;
  children: ReactNode;
}) {
  return (
    <SearchContext.Provider value={{ query: query.trim(), section }}>
      {children}
    </SearchContext.Provider>
  );
}

function useSettingsSearch() {
  return useContext(SearchContext);
}

function matchesQuery(query: string, ...texts: (ReactNode | undefined)[]) {
  if (!query) return true;
  const needle = query.toLocaleLowerCase();
  return texts.some(
    (text) => typeof text === "string" && text.toLocaleLowerCase().includes(needle),
  );
}

// Marks the first match in a plain string; anything else is returned as it is.
function Marked({ text }: { text: ReactNode }) {
  const { query } = useSettingsSearch();
  if (!query || typeof text !== "string") return <>{text}</>;
  const at = text.toLocaleLowerCase().indexOf(query.toLocaleLowerCase());
  if (at < 0) return <>{text}</>;
  return (
    <>
      {text.slice(0, at)}
      <mark className="rounded-[3px] bg-hk-strong px-px text-inherit">
        {text.slice(at, at + query.length)}
      </mark>
      {text.slice(at + query.length)}
    </>
  );
}

// The navigation's header: 52 px, its title 4 px below the centre so it clears the dialog's corner.
function SettingsNavHeader({ className, ...props }: ComponentProps<"div">) {
  return (
    <div
      data-slot="settings-nav-header"
      className={cn(
        "flex h-13 shrink-0 items-center ps-5 pe-2 pt-1 text-hk-ui font-semibold",
        className,
      )}
      {...props}
    />
  );
}

// A group's heading in the navigation, with an optional action (+) at its end.
function SettingsNavLabel({
  action,
  className,
  children,
  ...props
}: ComponentProps<"div"> & { action?: ReactNode }) {
  return (
    <div
      data-slot="settings-nav-label"
      className={cn(
        "flex h-8 shrink-0 items-end justify-between ps-5 pe-2.5 pb-1 text-hk-label text-hk-muted select-none",
        className,
      )}
      {...props}
    >
      <span className="pb-0.5">{children}</span>
      {action}
    </div>
  );
}

// The section's column: at most 800 px, centred. Under 600 px a row's control moves under its text.
function SettingsPage({ className, ...props }: ComponentProps<"div">) {
  return (
    <div data-slot="settings-page" className="@container">
      <div
        className={cn(
          "mx-auto w-full max-w-200 px-10 pt-9 pb-16 text-hk-ui text-hk-ink @max-[600px]:px-6 @max-[600px]:pt-7",
          className,
        )}
        {...props}
      />
    </div>
  );
}

function SettingsHeader({
  title,
  description,
  leading,
  back,
  actions,
  className,
}: {
  title: ReactNode;
  description?: ReactNode;
  // A picture before the title: a workspace's avatar, a provider's mark.
  leading?: ReactNode;
  // The way back from a deeper level, above the title.
  back?: ReactNode;
  actions?: ReactNode;
  className?: string;
}) {
  const { query } = useSettingsSearch();
  if (query) return null;
  return (
    <header data-slot="settings-header" className={cn("mb-7", className)}>
      {back ? <div className="-ms-3 mb-3">{back}</div> : null}
      <div className="flex items-center gap-3.5">
        {leading ? <div className="flex shrink-0">{leading}</div> : null}
        <div className="min-w-0 flex-1">
          <h1 className="text-lg leading-6.5 font-semibold tracking-[-0.005em] text-hk-ink">
            {title}
          </h1>
          {description ? <p className="mt-1 leading-normal text-hk-soft">{description}</p> : null}
        </div>
        {actions ? <div className="flex shrink-0 items-center gap-1.5">{actions}</div> : null}
      </div>
    </header>
  );
}

// An open group: a muted heading, 32 px above it, 8 px to its first row. It hides when a search
// leaves it no rows.
function SettingsGroup({
  title,
  className,
  children,
  ...props
}: Omit<ComponentProps<"section">, "title"> & { title?: ReactNode }) {
  const { query, section } = useSettingsSearch();
  return (
    <section
      data-slot="settings-group"
      className={cn(
        "mt-8 first:mt-0 not-has-[[data-slot=settings-row]]:hidden [[data-slot=settings-header]+&]:mt-0",
        className,
      )}
      {...props}
    >
      {title ? (
        <h2 className="mb-2 text-hk-label text-hk-muted">
          {query && section ? `${section} › ` : null}
          {title}
        </h2>
      ) : null}
      {children}
    </section>
  );
}

function SettingsRow({
  title,
  description,
  control,
  htmlFor,
  keywords,
  inline,
  leading,
  className,
  children,
}: {
  title: ReactNode;
  // A 16 px mark before the text: a provider's logo.
  leading?: ReactNode;
  description?: ReactNode;
  // At the right: a switch, a select, a button or a value.
  control?: ReactNode;
  // Makes the title the control's label.
  htmlFor?: string;
  // Other words the search should find this row by.
  keywords?: string;
  // A small control (a switch) that stays beside the text on a narrow window.
  inline?: boolean;
  className?: string;
  // Full width under the row: a list, a path, an error.
  children?: ReactNode;
}) {
  const { query } = useSettingsSearch();
  if (!matchesQuery(query, title, description, keywords)) return null;
  const Title = htmlFor ? "label" : "div";
  return (
    <div data-slot="settings-row" className={cn("py-2.5", className)}>
      <div
        className={cn(
          "flex min-h-8 items-center gap-8",
          !inline && "@max-[600px]:flex-wrap @max-[600px]:gap-2",
        )}
      >
        {leading ? (
          <div className="-me-5 grid size-4 shrink-0 place-items-center self-start pt-0.5 text-hk-muted">
            {leading}
          </div>
        ) : null}
        <div className="min-w-0 flex-1">
          <Title htmlFor={htmlFor} className="block leading-5 text-hk-ink">
            <Marked text={title} />
          </Title>
          {description ? (
            <div className="mt-px text-hk-label leading-[17px] text-hk-muted">
              <Marked text={description} />
            </div>
          ) : null}
        </div>
        {control ? (
          <div
            className={cn(
              "flex shrink-0 items-center justify-end gap-1.5",
              !inline && "@max-[600px]:basis-full @max-[600px]:justify-start",
            )}
          >
            {control}
          </div>
        ) : null}
      </div>
      {children ? (
        <InRowContext.Provider value>
          <div className="mt-2.5">{children}</div>
        </InRowContext.Provider>
      ) : null}
    </div>
  );
}

// A value that can't be changed here, in the control's place. `mono` for a path or an id, on its
// own line under a row.
function SettingsValue({ mono, className, ...props }: ComponentProps<"span"> & { mono?: boolean }) {
  return (
    <span
      className={cn(
        "text-hk-muted",
        mono && "block truncate font-hk-mono text-hk-label",
        className,
      )}
      {...props}
    />
  );
}

// A provider's or tool's picture beside a section's title: a 36 px tile on the field's ground. An
// image fills it.
function SettingsMark({ className, ...props }: ComponentProps<"span">) {
  return (
    <span
      aria-hidden
      className={cn(
        "grid size-9 shrink-0 place-items-center overflow-hidden rounded-hk-lg bg-hk-hover text-hk-ink [&>img]:size-full [&>img]:object-contain [&>svg]:size-5",
        className,
      )}
      {...props}
    />
  );
}

const MESSAGE_ICONS = {
  note: InformationCircleIcon,
  done: Tick02Icon,
  warn: Alert02Icon,
  error: Alert02Icon,
};

// A line said under a group or row, with an icon so it never relies on colour alone.
function SettingsMessage({
  tone = "note",
  title,
  className,
  children,
  ...props
}: Omit<ComponentProps<"div">, "title"> & {
  tone?: "note" | "done" | "warn" | "error";
  title?: ReactNode;
}) {
  const { query } = useSettingsSearch();
  const inRow = useContext(InRowContext);
  if (query && !inRow) return null;
  return (
    <div
      data-slot="settings-message"
      data-tone={tone}
      role={tone === "error" ? "alert" : undefined}
      className={cn(
        "flex gap-2 py-1.5 text-hk-label leading-[17px] text-hk-muted",
        "data-[tone=done]:text-hk-success data-[tone=error]:text-hk-danger data-[tone=warn]:text-hk-warn",
        className,
      )}
      {...props}
    >
      <Icon icon={MESSAGE_ICONS[tone]} size={14} className="mt-px" />
      <div className="min-w-0 flex-1">
        {title ? <div className="font-medium">{title}</div> : null}
        {children ? <div className={title ? "mt-0.5" : undefined}>{children}</div> : null}
      </div>
    </div>
  );
}

// One of a list of things that each have a page of their own: 40 px, a chevron at its end. Its ground
// reaches 12 px past the column when the list around it has -mx-3, so its text keeps the edge.
// size="l" is 56 px, for a SettingsMark and a SettingsLinkText with two lines.
function SettingsLink({
  size = "m",
  className,
  children,
  ...props
}: ComponentProps<"button"> & { size?: "m" | "l" }) {
  return (
    <button
      type="button"
      data-slot="settings-link"
      data-size={size}
      className={cn(
        "flex h-10 w-full data-[size=l]:h-14 items-center gap-3 rounded-hk-md px-3 text-start text-hk-ink select-none hover:bg-hk-hover",
        "outline-0 -outline-offset-2 outline-hk-ring focus-visible:outline-2",
        className,
      )}
      {...props}
    >
      {children}
      <Icon icon={ArrowRight01Icon} size={14} className="ms-auto shrink-0 text-hk-muted" />
    </button>
  );
}

function SettingsLinkText({ title, description }: { title: ReactNode; description?: ReactNode }) {
  return (
    <span className="min-w-0 flex-1">
      <span className="block truncate leading-5">{title}</span>
      {description ? (
        <span className="block truncate text-hk-label leading-[17px] text-hk-muted">
          {description}
        </span>
      ) : null}
    </span>
  );
}

// A wide picture in a section's column. Its place is kept while it loads.
function SettingsPicture({ className, alt, ...props }: ComponentProps<"img">) {
  return (
    <img
      data-slot="settings-picture"
      alt={alt}
      className={cn(
        "block aspect-1200/630 w-full rounded-hk-lg bg-hk-hover object-contain",
        className,
      )}
      {...props}
    />
  );
}

export {
  SettingsGroup,
  SettingsHeader,
  SettingsLink,
  SettingsLinkText,
  SettingsMark,
  SettingsMessage,
  SettingsNavHeader,
  SettingsNavLabel,
  SettingsPage,
  SettingsPicture,
  SettingsRow,
  SettingsSearch,
  SettingsValue,
  matchesQuery,
  useSettingsSearch,
};

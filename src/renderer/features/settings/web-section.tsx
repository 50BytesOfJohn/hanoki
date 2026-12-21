import {
  SettingsGroup,
  SettingsHeader,
  SettingsRow,
  SettingsValue,
} from "@hanoki/ui/components/settings";

export function WebSection() {
  return (
    <>
      <SettingsHeader
        title="Web search"
        description="How chats look things up on the web and read pages."
      />
      <SettingsGroup title="Services">
        <SettingsRow
          title="Web search"
          description="Finds pages for a question."
          control={<SettingsValue>Firecrawl</SettingsValue>}
        />
        <SettingsRow
          title="Reading pages"
          description="Reads a page from a link, as text."
          keywords="fetch"
          control={<SettingsValue>Firecrawl</SettingsValue>}
        />
      </SettingsGroup>
    </>
  );
}

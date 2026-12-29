import { useQuery } from "@tanstack/react-query";
import { StickyNote03Icon, Link01Icon } from "@hugeicons/core-free-icons";

import { Empty } from "@hanoki/ui/components/empty";
import { Panel, PanelHeader, PanelNote, PanelScroll } from "@hanoki/ui/components/panel";
import { Row, RowIcon, RowLabel } from "@hanoki/ui/components/row";
import { Stack } from "@hanoki/ui/components/stack";
import { markdownApi } from "@/api/markdown";
import { queryKeys } from "@/queries/keys";
import { openNoteBeside } from "./wikilink-ui";

/** Backlinks: the notes that link to this one, each with the words around its link. */
export function BacklinksSidebar({ itemId }: { itemId: string }) {
  const { data: links, isError } = useQuery({
    queryKey: queryKeys.notes.backlinks(itemId),
    queryFn: () => markdownApi.listBacklinks(itemId),
  });

  return (
    <Panel>
      <PanelHeader title="Backlinks" />
      <PanelScroll className="flex flex-col gap-1">
        {isError ? <PanelNote>Backlinks could not be loaded.</PanelNote> : null}
        {links?.length === 0 ? (
          <Empty icons={[StickyNote03Icon, Link01Icon]} title="Nothing links here yet">
            Type [[ in another note to link to this one.
          </Empty>
        ) : null}
        {links?.map((link) => (
          <Row
            key={link.itemId}
            multiline
            render={<button type="button" onClick={() => openNoteBeside(link.itemId)} />}
          >
            <RowIcon icon={StickyNote03Icon} />
            <Stack className="flex-1">
              <RowLabel lines={2} className="text-hk-ink">
                {link.title}
              </RowLabel>
              {link.snippet ? (
                <RowLabel lines={2} className="text-hk-muted">
                  {link.snippet}
                </RowLabel>
              ) : null}
            </Stack>
          </Row>
        ))}
      </PanelScroll>
    </Panel>
  );
}

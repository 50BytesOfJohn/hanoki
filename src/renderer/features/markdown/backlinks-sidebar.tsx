import { useQuery } from "@tanstack/react-query";
import { StickyNote03Icon, Link01Icon } from "@hugeicons/core-free-icons";

import { Empty } from "@hanoki/ui/components/empty";
import { Panel, PanelHeader, PanelNote, PanelScroll } from "@hanoki/ui/components/panel";
import { Row, RowIcon, RowLabel } from "@hanoki/ui/components/row";
import { Stack } from "@hanoki/ui/components/stack";
import { markdownApi } from "@/api/markdown";
import { selectRightSidebarPaneId } from "@/features/shell/right-sidebar";
import { ShellPortal } from "@/features/shell/shell-slots";
import { useWorkspaceStore } from "@/features/workspace/store";
import { queryKeys } from "@/queries/keys";
import { openNoteBeside } from "./wikilink-ui";

/** Fills the right sidebar while it belongs to this note's pane. Every open pane stays mounted. */
export function BacklinksSlot({ itemId, paneId }: { itemId: string; paneId: string }) {
  const isShown = useWorkspaceStore((state) => selectRightSidebarPaneId(state) === paneId);
  return isShown ? (
    <ShellPortal name="right-sidebar">
      <BacklinksSidebar itemId={itemId} />
    </ShellPortal>
  ) : null;
}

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

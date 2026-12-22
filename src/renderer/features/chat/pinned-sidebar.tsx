import { useQuery } from "@tanstack/react-query";
import { LeafIcon, PinIcon } from "@hugeicons/core-free-icons";

import { Empty } from "@hanoki/ui/components/empty";
import { Panel, PanelHeader, PanelScroll } from "@hanoki/ui/components/panel";
import { Row, RowIcon, RowLabel } from "@hanoki/ui/components/row";
import { useChatId, useChatMessages, useChatSwitchBranch } from "@/features/chat/chat-context";
import { getPinnedBranchesQueryOptions } from "@/queries/chats";
import { jumpToMessage } from "./jump-to-message";

/**
 * Pinned: the right sidebar's panel for the replies and branches pinned in the chat in front. One
 * row each with the sage pin and a few lines of the message, so a branch is found by what it says.
 * A click brings the message in, switching to its branch first when it is on another one.
 */
export function PinnedSidebar() {
  const chatId = useChatId();
  const messages = useChatMessages();
  const switchBranch = useChatSwitchBranch();
  const { data: pinned = [], isPending } = useQuery({
    ...getPinnedBranchesQueryOptions(),
    select: (all) => all.filter((summary) => summary.chatId === chatId),
  });
  const onBranch = new Set(messages.map((message) => message.id));

  return (
    <Panel>
      <PanelHeader title="Pinned" />
      <PanelScroll className="flex flex-col gap-1">
        {!isPending && pinned.length === 0 ? (
          <Empty icons={[LeafIcon, PinIcon]} title="Nothing pinned yet">
            Pin a reply to keep its branch here.
          </Empty>
        ) : null}
        {pinned.map((summary) => {
          const onYourBranch = onBranch.has(summary.messageId);
          return (
            <Row
              key={summary.messageId}
              multiline
              render={
                <button
                  type="button"
                  onClick={() => {
                    // Switching resolves to the newest leaf under the pin, so a pin already on
                    // your branch is only brought into view: you stay where you are.
                    if (onYourBranch) return void jumpToMessage(summary.messageId);
                    void switchBranch(summary.messageId).then(() =>
                      requestAnimationFrame(() => jumpToMessage(summary.messageId)),
                    );
                  }}
                />
              }
            >
              <RowIcon icon={PinIcon} className="text-hk-accent" />
              <RowLabel lines={3}>{summary.textPreview.trim() || "Pinned message"}</RowLabel>
            </Row>
          );
        })}
      </PanelScroll>
    </Panel>
  );
}

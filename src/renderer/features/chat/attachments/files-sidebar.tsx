import * as React from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Add01Icon,
  Attachment01Icon,
  FileEmpty02Icon,
  GitBranchIcon,
} from "@hugeicons/core-free-icons";

import { Empty } from "@hanoki/ui/components/empty";
import { Icon } from "@hanoki/ui/components/icon";
import {
  Menu,
  MenuContent,
  MenuContextTrigger,
  MenuItem,
  MenuSeparator,
} from "@hanoki/ui/components/menu";
import { Panel, PanelHeader, PanelNote, PanelScroll } from "@hanoki/ui/components/panel";
import {
  Row,
  RowAction,
  RowEnd,
  RowIcon,
  RowItem,
  RowLabel,
  RowPhoto,
} from "@hanoki/ui/components/row";
import { Toggle } from "@hanoki/ui/components/toggle";
import { isImageAttachment, type ChatAttachment } from "@shared/chat/attachments";

import {
  useChatEditingMessageId,
  useChatFileMessages,
  useChatId,
  useChatIsHistoryLoading,
  useChatIsInteractionLocked,
} from "@/features/chat/chat-context";
import { useShellPreferences } from "@/features/shell/shell-store";
import { getAllChatMessagesQueryOptions } from "@/queries/chats";
import { queryKeys } from "@/queries/keys";
import { requestMessageReveal } from "../message-reveal";
import { collectChatFiles, type ChatFile } from "./chat-files";
import { getFileIcon, openStoredFile } from "./stored-file";

/**
 * Files: the right sidebar's panel for the files on the chat's messages, newest first. A click
 * opens one, + puts it on the message being written, and the right-click menu also leads to its
 * message. The header's toggle adds the files of every other branch.
 */
export function FilesSidebar({ onAddFile }: { onAddFile: (file: ChatAttachment) => void }) {
  const chatId = useChatId();
  const branch = useChatFileMessages();
  const isHistoryLoading = useChatIsHistoryLoading();
  const isLocked = useChatIsInteractionLocked();
  // The composer is off while a sent message is edited.
  const canAdd = useChatEditingMessageId() === null;
  const showsAll = useShellPreferences((state) => state.filesFromAllBranches);
  const setShowsAll = useShellPreferences((state) => state.setFilesFromAllBranches);
  const queryClient = useQueryClient();
  const all = useQuery(getAllChatMessagesQueryOptions(chatId, { enabled: showsAll }));

  // Sending, deleting and switching all change the branch, and nothing else refreshes this query.
  React.useEffect(() => {
    void queryClient.invalidateQueries({ queryKey: queryKeys.chats.allMessages(chatId) });
  }, [branch.key, chatId, queryClient]);

  const files = React.useMemo(
    () => collectChatFiles(branch.messages, showsAll ? all.data : undefined),
    [all.data, branch.messages, showsAll],
  );
  const isLoading = isHistoryLoading || (showsAll && all.isPending);
  const hasAllError = showsAll && all.isError;

  return (
    <Panel>
      <PanelHeader title="Files">
        <Toggle
          size="s"
          icon={GitBranchIcon}
          label="Files from all branches"
          pressed={showsAll}
          onPressedChange={setShowsAll}
        />
      </PanelHeader>
      <PanelScroll>
        {hasAllError ? (
          <PanelNote tone="warn">Files on other branches couldn't be loaded.</PanelNote>
        ) : null}
        {files.length > 0 ? (
          <ul aria-label="Files">
            {files.map((file) => (
              <FileRow
                key={file.url}
                chatId={chatId}
                file={file}
                canAdd={canAdd}
                isLocked={isLocked}
                onAddFile={onAddFile}
              />
            ))}
          </ul>
        ) : isLoading || hasAllError ? null : (
          <Empty
            icons={[Attachment01Icon, FileEmpty02Icon]}
            title={showsAll ? "No files yet" : "No files on this branch"}
          >
            Files you add to messages are kept here.
          </Empty>
        )}
      </PanelScroll>
    </Panel>
  );
}

function FileRow({
  chatId,
  file,
  canAdd,
  isLocked,
  onAddFile,
}: {
  chatId: string;
  file: ChatFile;
  canAdd: boolean;
  isLocked: boolean;
  onAddFile: (file: ChatAttachment) => void;
}) {
  const { filename, mediaType, messageId, onBranch, url } = file;
  const add = () => onAddFile({ url, mediaType, filename });

  return (
    <Menu>
      <MenuContextTrigger render={<RowItem />}>
        <Row
          title={filename}
          render={<button type="button" onClick={() => openStoredFile(file)} />}
        >
          {isImageAttachment(file) ? (
            <RowPhoto src={url} />
          ) : (
            <RowIcon icon={getFileIcon(mediaType)} />
          )}
          <RowLabel>{filename}</RowLabel>
          {onBranch ? null : (
            <>
              <span className="sr-only">, on another branch</span>
              <RowEnd className="pe-1.5">
                <Icon icon={GitBranchIcon} size={12} />
              </RowEnd>
            </>
          )}
        </Row>
        <RowAction
          icon={Add01Icon}
          label="Add to message"
          aria-label={`Add ${filename} to message`}
          disabled={!canAdd}
          onClick={add}
        />
      </MenuContextTrigger>
      <MenuContent aria-label={filename}>
        <MenuItem icon={Add01Icon} disabled={!canAdd} onSelect={add}>
          Add to message
        </MenuItem>
        <MenuItem onSelect={() => openStoredFile(file)}>Open</MenuItem>
        <MenuSeparator />
        {/* A reply being written stays in view; its branch can't be left halfway. */}
        <MenuItem
          disabled={!onBranch && isLocked}
          onSelect={() => requestMessageReveal({ chatId, messageId })}
        >
          Go to message
        </MenuItem>
      </MenuContent>
    </Menu>
  );
}

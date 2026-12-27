import * as React from "react";
import { AttachmentLine, AttachmentLink } from "@hanoki/ui/components/attachments";
import {
  getAttachmentName,
  getAttachmentParts,
  summarizeAttachmentNames,
} from "@shared/chat/attachments";
import type { HanokiUiMessage } from "@shared/chat/message-metadata";

import { openStoredFile } from "./stored-file";

/** “With Plan.pdf, river.png and 3 more” above your message; each name opens the file. */
export function MessageAttachments({ message }: { message: HanokiUiMessage }) {
  const [showAll, setShowAll] = React.useState(false);
  const files = getAttachmentParts(message);
  if (files.length === 0) return null;
  const { shown, more } = showAll
    ? { shown: files.length, more: 0 }
    : summarizeAttachmentNames(files.map(getAttachmentName));

  return (
    <AttachmentLine className="max-w-[85%] px-1">
      With{" "}
      {files.slice(0, shown).map((file, index) => (
        <React.Fragment key={`${file.url}:${index}`}>
          {index === 0 ? null : more === 0 && index === shown - 1 ? " and " : ", "}
          <AttachmentLink onClick={() => openStoredFile(file)}>
            {getAttachmentName(file)}
          </AttachmentLink>
        </React.Fragment>
      ))}
      {more > 0 ? (
        <>
          {" and "}
          <AttachmentLink onClick={() => setShowAll(true)}>{more} more</AttachmentLink>
        </>
      ) : null}
    </AttachmentLine>
  );
}

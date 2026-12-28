import * as React from "react";
import { NodeViewWrapper, type ReactNodeViewProps } from "@tiptap/react";
import { MediaFile } from "@hanoki/ui/components/media";
import { DOCUMENT_MEDIA_TYPES, PDF_MEDIA_TYPE } from "@shared/chat/attachments";

import { getFileIcon, openStoredFile } from "@/features/chat/attachments/stored-file";

const AudioPlayer = React.lazy(() =>
  import("@hanoki/ui/components/media-player").then((module) => ({ default: module.AudioPlayer })),
);
const VideoPlayer = React.lazy(() =>
  import("@hanoki/ui/components/media-player").then((module) => ({ default: module.VideoPlayer })),
);

const VIDEO = new Set(["mp4", "m4v", "mov", "webm", "ogv"]);
const AUDIO = new Set(["mp3", "m4a", "aac", "wav", "ogg", "oga", "opus", "flac"]);
const MEDIA_TYPES: Record<string, string> = { ...DOCUMENT_MEDIA_TYPES, pdf: PDF_MEDIA_TYPE };

export function NoteFileView({ node }: ReactNodeViewProps) {
  const src = String(node.attrs["src"]);
  const name = String(node.attrs["name"]) || "Untitled file";
  const extension = /\.([a-z\d]+)$/i.exec(name)?.[1]?.toLowerCase() ?? "";
  // A format the app can't play is still a file to open.
  const [cantPlay, setCantPlay] = React.useState(false);
  const kind = cantPlay
    ? "file"
    : VIDEO.has(extension)
      ? "video"
      : AUDIO.has(extension)
        ? "audio"
        : "file";
  const row = (
    <MediaFile
      icon={getFileIcon(MEDIA_TYPES[extension] ?? "")}
      name={name}
      detail={extension ? extension.toUpperCase() : undefined}
      onClick={() => openStoredFile({ url: src, filename: name })}
    />
  );
  return (
    <NodeViewWrapper contentEditable={false}>
      <div data-prose="file">
        {kind === "file" ? (
          row
        ) : (
          <React.Suspense fallback={row}>
            {kind === "video" ? (
              <VideoPlayer src={src} name={name} onError={() => setCantPlay(true)} />
            ) : (
              <AudioPlayer
                src={src}
                title={name.replace(/\.[^.]+$/, "")}
                onError={() => setCantPlay(true)}
              />
            )}
          </React.Suspense>
        )}
      </div>
    </NodeViewWrapper>
  );
}

import * as React from "react";
import type { Editor } from "@tiptap/core";
import {
  Dialog,
  DialogBar,
  DialogBarContext,
  DialogContent,
  DialogFill,
  DialogTitle,
} from "@hanoki/ui/components/dialog";
import type { MediaAlbumItem } from "@hanoki/ui/components/media";
import type { MediaViewerHandle } from "@hanoki/ui/components/media-viewer";

const MediaViewer = React.lazy(() =>
  import("@hanoki/ui/components/media-viewer").then((module) => ({ default: module.MediaViewer })),
);

const requests = new WeakMap<Editor, (src: string) => void>();

/** Shows the picture at full size, with the note's other pictures beside it. */
export function showNotePicture(editor: Editor, src: string): void {
  requests.get(editor)?.(src);
}

export function NotePictureViewer({ editor }: { editor: Editor }) {
  const [shown, setShown] = React.useState<{ items: MediaAlbumItem[]; index: number } | null>(null);
  const viewer = React.useRef<MediaViewerHandle>(null);

  React.useEffect(() => {
    requests.set(editor, (src) => {
      const items = collectPictures(editor);
      const index = items.findIndex((item) => item.src === src);
      if (index !== -1) setShown({ items, index });
    });
    return () => {
      requests.delete(editor);
    };
  }, [editor]);

  if (!shown) return null;
  const { items, index } = shown;
  return (
    <Dialog open onOpenChange={(open) => (open ? undefined : setShown(null))}>
      <DialogContent
        size="l"
        initialFocus="content"
        onKeyDown={(event: React.KeyboardEvent) => {
          if (event.key === "ArrowLeft" && index > 0) viewer.current?.prev();
          if (event.key === "ArrowRight" && index < items.length - 1) viewer.current?.next();
        }}
      >
        <DialogBar>
          <DialogTitle className="min-w-0 truncate">{items[index]!.name}</DialogTitle>
          {items.length > 1 ? (
            <DialogBarContext className="shrink-0 tabular-nums">
              {index + 1} of {items.length}
            </DialogBarContext>
          ) : null}
        </DialogBar>
        <DialogFill>
          <React.Suspense fallback={null}>
            <MediaViewer
              ref={viewer}
              items={items}
              index={index}
              onIndexChange={(next) => setShown({ items, index: next })}
            />
          </React.Suspense>
        </DialogFill>
      </DialogContent>
    </Dialog>
  );
}

/** The same picture twice is one here: it is found again by its address. */
function collectPictures(editor: Editor): MediaAlbumItem[] {
  const items = new Map<string, MediaAlbumItem>();
  editor.state.doc.descendants((node) => {
    if (node.type.name !== "image") return;
    const src = String(node.attrs["src"]);
    if (items.has(src)) return;
    const name = String(node.attrs["title"] || node.attrs["alt"] || "Picture");
    items.set(src, { key: src, kind: "image", name, src });
  });
  return [...items.values()];
}

import { cn } from "cn";
import { Handle, Position, type NodeProps } from "@xyflow/react";
import type { ChatGraphNode } from "./chat-graph-layout";

/**
 * A message on the map: a soft card on the page's ground, rounded like the chat's bubbles. Your
 * messages take the raised ground they have in the chat. Messages on the current branch carry a
 * sage mark and full ink; the others step back to muted text. The newest message on the branch
 * also gets a sage outline and says so in words.
 */
export function ChatGraphNodeView({ data }: NodeProps<ChatGraphNode>) {
  const isUser = data.role === "user";

  return (
    <>
      <Handle className="pointer-events-none opacity-0" position={Position.Top} type="target" />

      <div
        className={cn(
          "flex h-full w-full cursor-pointer flex-col gap-2 rounded-hk-sheet px-4 pt-3.5 pb-3 text-hk-ui",
          "outline-1 -outline-offset-1 outline-hk-hair transition-[outline-color,background-color] duration-(--hk-motion-fast) ease-hk",
          "hover:outline-hk-strong",
          isUser ? "bg-hk-raise" : "bg-hk-surface",
          data.isSelected &&
            "outline-2 -outline-offset-2 outline-hk-accent hover:outline-hk-accent",
        )}
      >
        <div className="flex h-[18px] items-center gap-2 text-hk-label text-hk-muted">
          <span
            aria-hidden
            className={cn(
              "size-1.5 shrink-0 rounded-full",
              data.isActivePath ? "bg-hk-accent" : "bg-hk-twig",
            )}
          />
          <span className="truncate">{isUser ? "You" : "Reply"}</span>
          <span className="flex-1" />
          {data.isSelected ? <span className="shrink-0">Latest on your branch</span> : null}
        </div>

        <p
          className={cn(
            "line-clamp-5 min-h-0 flex-1 leading-5",
            data.isActivePath ? "text-hk-ink" : "text-hk-muted",
          )}
        >
          {data.preview}
        </p>

        {data.hasMultipleChildren ? (
          <div className="text-hk-label text-hk-muted tabular-nums">{data.childCount} branches</div>
        ) : null}
      </div>

      <Handle className="pointer-events-none opacity-0" position={Position.Bottom} type="source" />
    </>
  );
}

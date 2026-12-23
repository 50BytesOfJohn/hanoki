import type { CSSProperties } from "react";
import { Position, type BuiltInEdge, type Node } from "@xyflow/react";
import { graphlib, layout } from "@dagrejs/dagre";
import type { HanokiUiMessage } from "@shared/chat/message-metadata";
import { getAttachmentNames } from "@shared/chat/attachments";
import { getTiptapMessageDisplayText } from "@shared/tiptap/extensions";

export const NODE_WIDTH = 320;
export const NODE_HEIGHT = 180;

export interface ChatGraphNodeData extends Record<string, unknown> {
  childCount: number;
  hasMultipleChildren: boolean;
  isActivePath: boolean;
  isSelected: boolean;
  preview: string;
  role: HanokiUiMessage["role"];
}

export type ChatGraphNode = Node<ChatGraphNodeData, "message">;

export function buildChatGraphLayout(
  messages: readonly HanokiUiMessage[],
  activeMessageIds: ReadonlySet<string>,
  selectedMessageId: string | null,
): {
  edges: BuiltInEdge[];
  nodes: ChatGraphNode[];
} {
  const dagreGraph = new graphlib.Graph().setDefaultEdgeLabel(() => ({}));
  dagreGraph.setGraph({
    edgesep: 32,
    marginx: 48,
    marginy: 48,
    nodesep: 48,
    rankdir: "TB",
    ranksep: 72,
  });

  const messageIds = new Set(messages.map((message) => message.id));
  const childrenByParentId = new Map<string | null, HanokiUiMessage[]>();

  for (const message of messages) {
    const parentId = message.metadata?.parentId ?? null;
    const children = childrenByParentId.get(parentId) ?? [];
    children.push(message);
    childrenByParentId.set(parentId, children);
  }

  for (const message of messages) {
    dagreGraph.setNode(message.id, { height: NODE_HEIGHT, width: NODE_WIDTH });
  }

  const edges: BuiltInEdge[] = [];

  for (const message of messages) {
    const parentId = message.metadata?.parentId ?? null;

    if (!parentId || !messageIds.has(parentId)) {
      continue;
    }

    dagreGraph.setEdge(parentId, message.id);

    const isActivePath = activeMessageIds.has(parentId) && activeMessageIds.has(message.id);

    // Your branch is drawn in sage (it's yours), the rest as the library's grey twig.
    edges.push({
      id: `${parentId}:${message.id}`,
      source: parentId,
      target: message.id,
      type: "smoothstep",
      pathOptions: { borderRadius: 16 },
      zIndex: isActivePath ? 1 : 0,
      // React Flow's own variables, which reach the path whether `style` lands on it or its group.
      // SAFETY: both keys are React Flow custom properties, which CSSProperties has no type for.
      style: {
        "--xy-edge-stroke": isActivePath ? "var(--hk-accent)" : "var(--hk-twig)",
        "--xy-edge-stroke-width": isActivePath ? 2.5 : 1.5,
      } as CSSProperties,
    });
  }

  layout(dagreGraph);

  const nodes: ChatGraphNode[] = messages.map((message) => {
    const layoutNode = dagreGraph.node(message.id);
    const childCount = childrenByParentId.get(message.id)?.length ?? 0;

    return {
      id: message.id,
      type: "message",
      data: {
        childCount,
        hasMultipleChildren: childCount > 1,
        isActivePath: activeMessageIds.has(message.id),
        isSelected: selectedMessageId === message.id,
        preview: getMessagePreview(message),
        role: message.role,
      },
      position: {
        x: layoutNode.x - NODE_WIDTH / 2,
        y: layoutNode.y - NODE_HEIGHT / 2,
      },
      initialHeight: NODE_HEIGHT,
      initialWidth: NODE_WIDTH,
      sourcePosition: Position.Bottom,
      style: {
        height: NODE_HEIGHT,
        width: NODE_WIDTH,
      },
      targetPosition: Position.Top,
    };
  });

  return { edges, nodes };
}

function getMessagePreview(message: HanokiUiMessage): string {
  const text =
    getTiptapMessageDisplayText(message).replace(/\s+/g, " ").trim() || getAttachmentNames(message);

  if (!text) {
    return message.role === "assistant" ? "Assistant response" : "Message";
  }

  if (text.length <= 220) {
    return text;
  }

  return `${text.slice(0, 217).trimEnd()}...`;
}

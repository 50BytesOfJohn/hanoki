import * as React from "react";
import {
  Background,
  Controls,
  MiniMap,
  ReactFlow,
  type NodeMouseHandler,
  type ReactFlowInstance,
} from "@xyflow/react";
import type { HanokiUiMessage } from "@shared/chat/message-metadata";

import { NODE_HEIGHT, NODE_WIDTH, buildChatGraphLayout } from "./chat-graph-layout";
import { ChatGraphNodeView } from "./chat-graph-node";

import "@xyflow/react/style.css";

const nodeTypes = {
  message: ChatGraphNodeView,
};

const MINIMAP_COLORS = {
  active: "var(--hk-accent)",
  default: "var(--hk-strong)",
};

// React Flow's own parts, set to Hanoki's grounds: the map sits on the page, its controls float
// like the app's menus.
// SAFETY: every key is a React Flow custom property, which CSSProperties has no type for.
const canvasStyle = {
  "--xy-background-color": "var(--hk-surface)",
  "--xy-node-border-radius": "var(--hk-radius-sheet)",
  "--xy-edge-stroke": "var(--hk-twig)",
  "--xy-controls-box-shadow": "var(--hk-pop-shadow)",
  "--xy-controls-button-background-color": "transparent",
  "--xy-controls-button-background-color-hover": "var(--hk-hover)",
  "--xy-controls-button-color": "var(--hk-muted)",
  "--xy-controls-button-color-hover": "var(--hk-ink)",
  "--xy-controls-button-border-color": "transparent",
  "--xy-minimap-background-color": "var(--hk-pop)",
  "--xy-attribution-background-color": "transparent",
} as React.CSSProperties;

const canvasClassName = [
  "h-full w-full",
  // Nodes are buttons to the keyboard: the app's focus ring, on the card's rounding.
  "[&_.react-flow__node]:rounded-hk-sheet [&_.react-flow__node:focus-visible]:outline-2 [&_.react-flow__node:focus-visible]:outline-offset-2 [&_.react-flow__node:focus-visible]:outline-hk-ring",
  "[&_.react-flow__attribution]:text-hk-muted [&_.react-flow__attribution_a]:text-hk-muted",
].join(" ");

interface ChatGraphCanvasProps {
  activeMessageIds: ReadonlySet<string>;
  focusMessageId: string | null;
  messages: readonly HanokiUiMessage[];
  onFocusHandled?: (messageId: string) => void;
  onSelectBranch: (messageId: string) => void;
  selectedMessageId: string | null;
}

export function ChatGraphCanvas({
  activeMessageIds,
  focusMessageId,
  messages,
  onFocusHandled,
  onSelectBranch,
  selectedMessageId,
}: ChatGraphCanvasProps) {
  const [reactFlow, setReactFlow] = React.useState<ReactFlowInstance | null>(null);
  const handledFocusIdRef = React.useRef<string | null>(null);
  const { edges, nodes } = React.useMemo(
    () => buildChatGraphLayout(messages, activeMessageIds, selectedMessageId),
    [activeMessageIds, messages, selectedMessageId],
  );

  const handleNodeClick = React.useCallback<NodeMouseHandler>(
    (_event, node) => {
      onSelectBranch(node.id);
    },
    [onSelectBranch],
  );

  React.useEffect(() => {
    if (!focusMessageId) {
      handledFocusIdRef.current = null;
      return;
    }

    if (!reactFlow?.viewportInitialized || handledFocusIdRef.current === focusMessageId) {
      return;
    }

    const node = nodes.find((entry) => entry.id === focusMessageId);
    if (!node) {
      return;
    }

    handledFocusIdRef.current = focusMessageId;

    void reactFlow.setCenter(node.position.x + NODE_WIDTH / 2, node.position.y + NODE_HEIGHT / 2, {
      duration: 0,
      zoom: Math.max(reactFlow.getZoom(), 0.95),
    });
    onFocusHandled?.(focusMessageId);
  }, [focusMessageId, nodes, onFocusHandled, reactFlow]);

  return (
    <div className={canvasClassName}>
      <ReactFlow
        key={messages.at(-1)?.id ?? "empty"}
        style={canvasStyle}
        fitView
        fitViewOptions={{ duration: 300, padding: "11%" }}
        edges={edges}
        elementsSelectable={false}
        maxZoom={1.6}
        minZoom={0.2}
        nodeTypes={nodeTypes}
        nodes={nodes}
        nodesConnectable={false}
        nodesDraggable={false}
        onlyRenderVisibleElements
        onInit={setReactFlow}
        onNodeClick={handleNodeClick}
        panOnScroll
      >
        <Background color="var(--hk-hair)" gap={24} size={1.25} />
        <MiniMap
          className="!overflow-hidden !rounded-hk-xl !shadow-hk-pop"
          maskColor="color-mix(in oklab, var(--hk-pop) 70%, transparent)"
          maskStrokeColor="var(--hk-line)"
          maskStrokeWidth={1}
          nodeBorderRadius={16}
          nodeColor={(node) =>
            node.data?.isActivePath ? MINIMAP_COLORS.active : MINIMAP_COLORS.default
          }
          nodeStrokeWidth={0}
          pannable
          zoomable
        />
        <Controls
          className="!flex !gap-0.5 !overflow-hidden !rounded-hk-xl !bg-hk-pop !p-0.5 [&_.react-flow__controls-button]:!size-7 [&_.react-flow__controls-button]:!rounded-hk-md [&_.react-flow__controls-button]:!border-0 [&_.react-flow__controls-button]:!transition-colors [&_.react-flow__controls-button]:!duration-(--hk-motion-fast) [&_.react-flow__controls-button_svg]:!max-h-3 [&_.react-flow__controls-button_svg]:!max-w-3 [&_.react-flow__controls-button_svg]:!fill-current"
          showInteractive={false}
        />
      </ReactFlow>
    </div>
  );
}

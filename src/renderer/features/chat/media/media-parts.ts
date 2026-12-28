import { isShowMediaOutput, SHOW_MEDIA_TOOL_NAME, type ShowMediaOutput } from "@shared/chat/media";

export interface ShownMediaPart {
  toolCallId: string;
  output: ShowMediaOutput;
}

/** A finished `showMedia` call. It belongs to the reply itself, not to the steps behind it. */
export function getShownMediaPart(part: { type: string }): ShownMediaPart | null {
  const call = part as {
    type: string;
    toolName?: string;
    toolCallId?: string;
    state?: string;
    output?: unknown;
  };
  const isShowMedia =
    call.type === `tool-${SHOW_MEDIA_TOOL_NAME}` ||
    (call.type === "dynamic-tool" && call.toolName === SHOW_MEDIA_TOOL_NAME);
  if (!isShowMedia || call.state !== "output-available" || !call.toolCallId) return null;
  return isShowMediaOutput(call.output)
    ? { toolCallId: call.toolCallId, output: call.output }
    : null;
}

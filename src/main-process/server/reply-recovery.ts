import { APICallError, StreamProviderError, type StreamTextTransform, type ToolSet } from "ai";

import { getModelReasoningEfforts } from "@shared/models/reasoning";
import type { ProviderId } from "@shared/providers/catalog";

const FIRST_CHUNK_TIMEOUT_MS = 2 * 60_000;
/** Hidden reasoning and slow local prompt processing both look like silence. */
const SLOW_START_TIMEOUT_MS = 10 * 60_000;

/** The provider opened a stream but sent no content before the timeout. */
export class ReplyTimeoutError extends Error {
  constructor() {
    super("The model didn't start replying in time. Try again, or pick another model.");
    this.name = "ReplyTimeoutError";
  }
}

/**
 * How long an open stream may stay silent before its first content. Only a
 * model known not to reason gets the short limit: others may think for minutes
 * without sending anything.
 */
export function getFirstChunkTimeoutMs(
  providerId: ProviderId,
  metadata: Record<string, unknown> | null | undefined,
): number {
  return getModelReasoningEfforts(providerId, metadata).length === 0
    ? FIRST_CHUNK_TIMEOUT_MS
    : SLOW_START_TIMEOUT_MS;
}

/**
 * Whether a failure in the middle of a reply is worth another try. The SDK's
 * own `streamRetries` count repeats every error, even a rejected key or an
 * empty balance, so retries are requested from `onError` with this instead.
 */
export function isRetryableReplyError(error: unknown): boolean {
  return (
    (StreamProviderError.isInstance(error) || APICallError.isInstance(error)) && error.isRetryable
  );
}

/**
 * Keeps a recovered or timed-out reply honest. Use it before other transforms.
 *
 * - The SDK can't take back text a failed attempt already sent, so a retry
 *   would repeat it. `reset-step` removes that attempt's parts from the message
 *   and keeps earlier steps. The SDK creates its transforms anew for each
 *   attempt, which is what marks a retry here.
 * - A timeout ends the stream as an abort, the same as the user pressing stop.
 *   It becomes an error, so it is shown and not saved as a stopped reply.
 *
 * Create one per request: it holds that request's state.
 */
export function createReplyRecoveryTransform<TOOLS extends ToolSet>(
  userSignal: AbortSignal,
): StreamTextTransform<TOOLS> {
  let hasStarted = false;
  // A retry can come before its step starts; a reset then would hit the previous step.
  let isStepOpen = false;

  return () => {
    const isRetry = hasStarted;
    hasStarted = true;

    return new TransformStream({
      start(controller) {
        if (isRetry && isStepOpen) controller.enqueue({ type: "reset-step" });
      },
      transform(part, controller) {
        if (part.type === "start-step") isStepOpen = true;
        else if (part.type === "finish-step") isStepOpen = false;

        controller.enqueue(
          part.type === "abort" && !userSignal.aborted
            ? { type: "error", error: new ReplyTimeoutError() }
            : part,
        );
      },
    });
  };
}

import * as React from "react";
import type { McpServerInfo } from "@shared/ipc";

import { SettingsMessage } from "@hanoki/ui/components/settings";
import { mcpServersApi } from "@/api/mcp-servers";

interface SignInMutation<TInput> {
  isPending: boolean;
  error: Error | null;
  mutateAsync: (input: TInput) => Promise<McpServerInfo>;
}

/** A sign-in that waits for the browser. Leaving the page or cancelling stops waiting. */
export function useSignInWait<TInput>(mutation: SignInMutation<TInput>) {
  const [isCancelled, setIsCancelled] = React.useState(false);
  const isWaiting = React.useRef(false);

  React.useEffect(
    () => () => {
      if (isWaiting.current) void mcpServersApi.cancelSignIn();
    },
    [],
  );

  return {
    isPending: mutation.isPending,
    error: isCancelled ? null : mutation.error,
    /** Null when it didn't work; `error` says why. */
    start: async (input: TInput): Promise<McpServerInfo | null> => {
      setIsCancelled(false);
      isWaiting.current = true;
      try {
        return await mutation.mutateAsync(input);
      } catch {
        return null;
      } finally {
        isWaiting.current = false;
      }
    },
    cancel: () => {
      setIsCancelled(true);
      void mcpServersApi.cancelSignIn();
    },
  };
}

export function SignInMessages({
  signIn,
  title,
}: {
  signIn: { isPending: boolean; error: Error | null };
  title: string;
}) {
  if (signIn.isPending) {
    return (
      <SettingsMessage>Finish the sign-in in your browser, then come back here.</SettingsMessage>
    );
  }
  return signIn.error ? (
    <SettingsMessage tone="error" title={title}>
      {errorMessage(signIn.error)}
    </SettingsMessage>
  ) : null;
}

export function errorMessage(error: Error): string {
  return (
    error.message
      .replace(/^Error invoking remote method '[^']*':\s*(?:\w*Error:\s*)?/, "")
      .trim() || "Something went wrong."
  );
}

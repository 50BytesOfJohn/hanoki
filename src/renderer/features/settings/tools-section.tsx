import * as React from "react";
import { useQuery } from "@tanstack/react-query";
import type { TerminalToolMode } from "@shared/ipc";

import { Button } from "@hanoki/ui/components/button";
import {
  SettingsGroup,
  SettingsHeader,
  SettingsMessage,
  SettingsRow,
  SettingsValue,
} from "@hanoki/ui/components/settings";
import { settingsApi } from "@/api/settings";
import { useUpdateTerminalToolSettings } from "@/mutations/settings";
import { toolSettingsQueryOptions } from "@/queries/settings";
import { OptionSelect } from "./option-select";

/*
 * Wording note: this page is read by people who have never opened a terminal. Both modes say what
 * happens on *their computer*, and the risky one says plainly what it gives up.
 */
const TERMINAL_MODES: ReadonlyArray<{ id: TerminalToolMode; label: string; description: string }> =
  [
    {
      id: "ask",
      label: "Ask me every time",
      description:
        "You see the exact command first and choose whether it runs. Nothing runs until you say yes.",
    },
    {
      id: "always",
      label: "Run without asking",
      description:
        "Commands run straight away, with no question. Convenient, and the least safe choice.",
    },
  ];

export function ToolsSection() {
  const { data: toolSettings, isPending } = useQuery(toolSettingsQueryOptions);
  const updateTerminal = useUpdateTerminalToolSettings();
  const [error, setError] = React.useState<string | null>(null);
  const terminal = toolSettings?.terminal;
  const mode = terminal?.mode ?? "ask";
  const isBusy = isPending || updateTerminal.isPending;

  function update(input: Parameters<typeof updateTerminal.mutate>[0]) {
    setError(null);
    updateTerminal.mutate(input, {
      onError: (cause) => setError(cause instanceof Error ? cause.message : "That didn't save."),
    });
  }

  async function chooseWorkingDirectory() {
    const picked = await settingsApi.pickTerminalWorkingDirectory();
    if (picked) update({ workingDirectory: picked });
  }

  return (
    <>
      <SettingsHeader
        title="Tools and MCP"
        description="Things a model may do beyond writing replies."
      />

      <SettingsGroup title="Terminal and files">
        <SettingsRow
          title="When a model wants to run a command"
          description={TERMINAL_MODES.find((option) => option.id === mode)?.description}
          keywords={`terminal shell ${terminal?.shell ?? ""}`}
          control={
            <OptionSelect
              label="When a model wants to run a command"
              value={mode}
              options={TERMINAL_MODES}
              disabled={isBusy}
              onChange={(next) => update({ mode: next })}
            />
          }
        >
          {mode === "always" ? (
            <SettingsMessage tone="warn" title="Commands run without your approval">
              A model can change or delete files, install software and send data over the network
              without asking. This includes instructions it picks up from what it reads, such as a
              web page or a file, not only what you type.
            </SettingsMessage>
          ) : null}
        </SettingsRow>
        <SettingsRow
          title="Starting folder"
          description="Where commands begin. It's a starting point, not a limit."
          keywords="working directory terminal"
          control={
            <Button disabled={isBusy} onClick={chooseWorkingDirectory}>
              Change…
            </Button>
          }
        >
          <SettingsValue mono>{terminal?.workingDirectory ?? "…"}</SettingsValue>
        </SettingsRow>
        <SettingsMessage>
          Commands run in {terminal?.shell ?? "your login shell"}, with your usual settings. A chat
          gets the terminal only when you turn it on, from the tools menu beside the message box or
          by typing @Terminal. Changes to your workspace, such as moving, renaming or deleting
          items, always ask first.
        </SettingsMessage>
      </SettingsGroup>

      {error ? <SettingsMessage tone="error">{error}</SettingsMessage> : null}

      <SettingsGroup title="MCP servers">
        <SettingsRow
          title="Connect an MCP server"
          description="Model Context Protocol servers aren't supported yet."
          keywords="mcp"
        />
      </SettingsGroup>
    </>
  );
}

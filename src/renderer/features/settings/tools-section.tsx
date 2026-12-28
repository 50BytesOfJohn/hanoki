import * as React from "react";
import { useQuery } from "@tanstack/react-query";
import type { ToolGroup } from "@shared/chat/tool-groups";
import type { TerminalToolMode } from "@shared/ipc";

import { Button } from "@hanoki/ui/components/button";
import {
  SettingsGroup,
  SettingsHeader,
  SettingsMessage,
  SettingsRow,
  SettingsValue,
} from "@hanoki/ui/components/settings";
import { Switch } from "@hanoki/ui/components/switch";
import { settingsApi } from "@/api/settings";
import { useUpdateTerminalToolSettings, useUpdateToolDefaults } from "@/mutations/settings";
import { toolSettingsQueryOptions } from "@/queries/settings";
import { OptionSelect } from "./option-select";

const DEFAULT_TOOLS: ReadonlyArray<{ id: ToolGroup; title: string; description: string }> = [
  { id: "web", title: "Web", description: "Search the web and read pages." },
  {
    id: "files",
    title: "Files",
    description: "Read, save, edit and download files on this computer.",
  },
  { id: "terminal", title: "Terminal", description: "Run commands on this computer." },
  {
    id: "hanoki",
    title: "Hanoki",
    description: "Find, make and change chats, notes and folders in your workspace.",
  },
];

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
        "You see the exact command or file first and choose. Nothing happens until you say yes.",
    },
    {
      id: "always",
      label: "Run without asking (risky)",
      description:
        "Commands and file changes happen straight away, in every chat. The least safe choice.",
    },
  ];

export function ToolsSection() {
  const { data: toolSettings, isPending } = useQuery(toolSettingsQueryOptions);
  const updateTerminal = useUpdateTerminalToolSettings();
  const updateDefaults = useUpdateToolDefaults();
  const [error, setError] = React.useState<string | null>(null);
  const terminal = toolSettings?.terminal;
  const mode = terminal?.mode ?? "ask";
  const isBusy = isPending || updateTerminal.isPending || updateDefaults.isPending;

  const showError = (cause: unknown) =>
    setError(cause instanceof Error ? cause.message : "That didn't save.");

  function update(input: Parameters<typeof updateTerminal.mutate>[0]) {
    setError(null);
    updateTerminal.mutate(input, { onError: showError });
  }

  function updateDefault(group: ToolGroup, enabled: boolean) {
    setError(null);
    updateDefaults.mutate({ [group]: enabled }, { onError: showError });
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

      <SettingsGroup title="On by default">
        {DEFAULT_TOOLS.map((tool) => (
          <SettingsRow
            key={tool.id}
            title={tool.title}
            description={tool.description}
            keywords="default tools"
            inline
            control={
              <Switch
                aria-label={tool.title}
                checked={toolSettings?.defaults[tool.id] ?? false}
                disabled={isBusy}
                onCheckedChange={(checked) => updateDefault(tool.id, checked)}
              />
            }
          />
        ))}
        <SettingsMessage>
          A chat can turn each one on or off for itself, in the + menu beside the message box or in
          its Tools and MCP sidebar. A chat that has done so keeps its own choice.
        </SettingsMessage>
      </SettingsGroup>

      <SettingsGroup title="Terminal and files">
        <SettingsRow
          title="When a model wants to use your computer"
          description={TERMINAL_MODES.find((option) => option.id === mode)?.description}
          keywords={`terminal shell run command file ${terminal?.shell ?? ""}`}
          control={
            <OptionSelect
              label="When a model wants to use your computer"
              value={mode}
              options={TERMINAL_MODES}
              disabled={isBusy}
              onChange={(next) => update({ mode: next })}
            />
          }
        >
          {mode === "always" ? (
            <SettingsMessage tone="warn" title="Risky: commands and files don't ask first">
              This applies to every chat that has Terminal or Files on. A model can change or delete
              files, install software and send data over the network without asking. This includes
              instructions it picks up from what it reads, such as a web page or a file, not only
              what you type.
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
          Commands run in {terminal?.shell ?? "your login shell"}, with your usual settings. Changes
          to your workspace, such as moving, renaming or deleting items, always ask first.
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

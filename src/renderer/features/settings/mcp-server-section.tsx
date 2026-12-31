import * as React from "react";
import { useQuery } from "@tanstack/react-query";
import { Add01Icon, ArrowLeft01Icon, RefreshIcon } from "@hugeicons/core-free-icons";
import type { McpServerInfo } from "@shared/ipc";
import { parseMcpServerName } from "@shared/mcp/server-name";
import { parseMcpServerUrl } from "@shared/mcp/server-url";

import {
  AlertDialog,
  AlertDialogActions,
  AlertDialogClose,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@hanoki/ui/components/alert-dialog";
import { Button } from "@hanoki/ui/components/button";
import { Input } from "@hanoki/ui/components/input";
import {
  SettingsGroup,
  SettingsHeader,
  SettingsLink,
  SettingsMark,
  SettingsMessage,
  SettingsRow,
  SettingsValue,
} from "@hanoki/ui/components/settings";
import {
  useAddMcpServer,
  useDeleteMcpServer,
  useRefreshMcpServer,
  useRenameMcpServer,
  useSignInToMcpServer,
} from "@/mutations/mcp-servers";
import { listMcpServersQueryOptions } from "@/queries/mcp-servers";
import { ServerIcon } from "./marketplace-icon";
import { SignInMessages, errorMessage, useSignInWait } from "./mcp-sign-in";
import { SectionNotFound } from "./section-not-found";
import { useSettingsNavigation } from "./settings-address";
import { useSettingsDirty } from "./settings-dirty";

/** The servers in Tools and MCP. Each opens its own page. */
export function McpServersGroup() {
  const { go } = useSettingsNavigation();
  const { data: servers = [], error } = useQuery(listMcpServersQueryOptions);

  return (
    <SettingsGroup title="MCP servers">
      <SettingsRow
        title="Your servers"
        description={
          servers.length === 0
            ? "None yet. A server gives models tools from another service, such as your issues or documents."
            : "Off in every chat until you turn one on there, beside its other tools."
        }
        keywords={`mcp model context protocol connect ${servers.map((server) => server.name).join(" ")}`}
        control={
          <>
            <Button onClick={() => go("marketplace")}>Browse the marketplace</Button>
            <Button icon={Add01Icon} onClick={() => go("tools/new")}>
              Add a server
            </Button>
          </>
        }
      >
        {servers.length > 0 ? (
          <div className="-mx-3">
            {servers.map((server) => (
              <SettingsLink key={server.id} onClick={() => go(`tools/${server.id}`)}>
                <span className="grid size-4 shrink-0 place-items-center">
                  <ServerIcon server={server} />
                </span>
                <span className="min-w-0 truncate">{server.name}</span>
                <SettingsValue>
                  {server.needsSignIn ? "Sign in again" : countTools(server)}
                </SettingsValue>
              </SettingsLink>
            ))}
          </div>
        ) : null}
        {error ? <SettingsMessage tone="error">{errorMessage(error)}</SettingsMessage> : null}
      </SettingsRow>
    </SettingsGroup>
  );
}

export function AddMcpServerSection() {
  const { go } = useSettingsNavigation();
  const addServer = useAddMcpServer();
  const [url, setUrl] = React.useState("");
  const [invalid, setInvalid] = React.useState<string | null>(null);
  const signIn = useSignInWait(addServer);
  useSettingsDirty(url.trim() !== "" && !addServer.isSuccess);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (addServer.isPending) return;
    const parsed = parseMcpServerUrl(url);
    if (!parsed.ok) {
      setInvalid(parsed.error);
      return;
    }
    const server = await signIn.start(parsed.value);
    if (server) go(`tools/${server.id}`);
  }

  return (
    <form noValidate onSubmit={(event) => void submit(event)}>
      <SettingsHeader
        back={<BackButton />}
        title="Add an MCP server"
        description="Models can use its tools in the chats you turn it on in."
      />
      <SettingsGroup title="Connection">
        <SettingsRow
          title="Server address"
          htmlFor="mcp-server-url"
          description="You'll sign in to it in your browser. The sign-in is kept encrypted on this computer."
          control={
            <Input
              id="mcp-server-url"
              className="w-80"
              type="url"
              autoComplete="off"
              spellCheck={false}
              placeholder="https://mcp.example.com/mcp"
              aria-invalid={invalid ? true : undefined}
              disabled={addServer.isPending}
              value={url}
              onChange={(event) => {
                setUrl(event.target.value);
                setInvalid(null);
                addServer.reset();
              }}
            />
          }
        >
          {invalid ? <SettingsMessage tone="error">{invalid}</SettingsMessage> : null}
        </SettingsRow>
        <SettingsMessage>
          Only add servers you trust. Tools a server marks as read-only run without asking; the
          others ask you first.
        </SettingsMessage>
      </SettingsGroup>
      <SignInMessages signIn={signIn} title="It wasn't added" />
      <div className="mt-4 flex items-center justify-end gap-1.5">
        {addServer.isPending ? <Button onClick={signIn.cancel}>Cancel</Button> : null}
        <Button
          type="submit"
          variant="primary"
          busyLabel={addServer.isPending ? "Signing in…" : undefined}
        >
          Add and sign in
        </Button>
      </div>
    </form>
  );
}

export function McpServerSection({ serverId }: { serverId: string }) {
  const { data: servers } = useQuery(listMcpServersQueryOptions);
  const server = servers?.find((candidate) => candidate.id === serverId);
  if (!server) return servers ? <SectionNotFound what="This MCP server" /> : null;

  return (
    <>
      <SettingsHeader
        back={<BackButton />}
        leading={
          <SettingsMark>
            <ServerIcon server={server} />
          </SettingsMark>
        }
        title={server.name}
        description={<span className="break-all">{server.url}</span>}
      />
      <SettingsGroup title="Name">
        <NameRow key={server.name} server={server} />
      </SettingsGroup>
      <ConnectionGroup server={server} />
      <ToolsGroup server={server} />
      {server.marketplace ? <SourceGroup pluginId={server.marketplace.pluginId} /> : null}
      <RemoveGroup server={server} />
    </>
  );
}

function BackButton() {
  const { go } = useSettingsNavigation();
  return (
    <Button variant="ghost" size="s" icon={ArrowLeft01Icon} onClick={() => go("tools")}>
      Tools and MCP
    </Button>
  );
}

function NameRow({ server }: { server: McpServerInfo }) {
  const rename = useRenameMcpServer();
  const [value, setValue] = React.useState(server.name);
  const [invalid, setInvalid] = React.useState<string | null>(null);
  const error = invalid ?? (rename.error ? errorMessage(rename.error) : null);

  function commit() {
    if (value.trim() === server.name) {
      setValue(server.name);
      setInvalid(null);
      return;
    }
    const parsed = parseMcpServerName(value);
    if (!parsed.ok) {
      setInvalid(parsed.error);
      return;
    }
    rename.mutate({ id: server.id, name: parsed.value });
  }

  return (
    <SettingsRow
      title="Display name"
      htmlFor="mcp-server-name"
      description="Shown in chats and in the list of servers."
      control={
        <Input
          id="mcp-server-name"
          className="w-55"
          autoComplete="off"
          aria-invalid={error ? true : undefined}
          value={value}
          disabled={rename.isPending}
          onChange={(event) => {
            setValue(event.target.value);
            setInvalid(null);
          }}
          onBlur={commit}
          onKeyDown={(event) => {
            if (event.key === "Enter") event.currentTarget.blur();
            if (event.key === "Escape" && value !== server.name) {
              event.stopPropagation();
              setValue(server.name);
              setInvalid(null);
            }
          }}
        />
      }
    >
      {error ? <SettingsMessage tone="error">{error}</SettingsMessage> : null}
    </SettingsRow>
  );
}

function ConnectionGroup({ server }: { server: McpServerInfo }) {
  const mutation = useSignInToMcpServer();
  const signIn = useSignInWait(mutation);

  return (
    <SettingsGroup title="Connection">
      <SettingsRow
        title={server.needsSignIn ? "Signed out" : "Connected"}
        description={
          server.needsSignIn
            ? "The server ended your sign-in. Chats can't use its tools until you sign in again."
            : "Sign in again to use another account."
        }
        control={
          <>
            {mutation.isPending ? <Button onClick={signIn.cancel}>Cancel</Button> : null}
            <Button
              variant={server.needsSignIn ? "primary" : "secondary"}
              busyLabel={mutation.isPending ? "Signing in…" : undefined}
              onClick={() => void signIn.start(server.id)}
            >
              Sign in again
            </Button>
          </>
        }
      />
      <SignInMessages signIn={signIn} title="You're not signed in" />
    </SettingsGroup>
  );
}

function ToolsGroup({ server }: { server: McpServerInfo }) {
  const refresh = useRefreshMcpServer();

  return (
    <SettingsGroup title="Tools">
      <SettingsRow
        title={countTools(server)}
        description="Turn the server on in a chat to use them there."
        control={
          <Button
            icon={RefreshIcon}
            disabled={server.needsSignIn}
            busyLabel={refresh.isPending ? "Refreshing…" : undefined}
            onClick={() => refresh.mutate(server.id)}
          >
            Refresh
          </Button>
        }
      >
        {refresh.error ? (
          <SettingsMessage tone="error" title="The tools couldn't be refreshed">
            {errorMessage(refresh.error)}
          </SettingsMessage>
        ) : null}
      </SettingsRow>
      {server.tools.map((tool) => (
        <SettingsRow
          key={tool.name}
          title={tool.title}
          description={
            tool.description ? <span className="line-clamp-2">{tool.description}</span> : undefined
          }
          inline
          control={<SettingsValue>{tool.isReadOnly ? "Read-only" : "Asks first"}</SettingsValue>}
        />
      ))}
    </SettingsGroup>
  );
}

function SourceGroup({ pluginId }: { pluginId: string }) {
  const { go } = useSettingsNavigation();
  return (
    <SettingsGroup title="Source">
      <SettingsRow
        title="Added from the marketplace"
        description="Its page there says who makes it and links to its guide."
        control={
          <Button onClick={() => go(`marketplace/${pluginId}`)}>Show in the marketplace</Button>
        }
      />
    </SettingsGroup>
  );
}

function RemoveGroup({ server }: { server: McpServerInfo }) {
  const { go } = useSettingsNavigation();
  const deleteServer = useDeleteMcpServer();

  async function remove() {
    try {
      await deleteServer.mutateAsync(server.id);
      go("tools");
    } catch {
      // Shown in the row.
    }
  }

  return (
    <SettingsGroup title="Remove">
      <AlertDialog
        onOpenChange={(open, { returnValue }) => {
          if (!open && returnValue === "confirm") void remove();
        }}
      >
        <SettingsRow
          title="Remove this server"
          description="Its sign-in leaves Hanoki. Chats that used it keep their messages."
          control={
            <AlertDialogTrigger render={<Button variant="danger" />}>Remove…</AlertDialogTrigger>
          }
        >
          {deleteServer.error ? (
            <SettingsMessage tone="error" title="It wasn't removed">
              {errorMessage(deleteServer.error)}
            </SettingsMessage>
          ) : null}
        </SettingsRow>
        <AlertDialogContent>
          <AlertDialogTitle>Remove “{server.name}”?</AlertDialogTitle>
          <AlertDialogDescription>
            Chats can't use its tools any more. To use it again, you add it and sign in again.
          </AlertDialogDescription>
          <AlertDialogActions>
            <AlertDialogClose>Cancel</AlertDialogClose>
            <AlertDialogClose variant="confirm" value="confirm">
              Remove
            </AlertDialogClose>
          </AlertDialogActions>
        </AlertDialogContent>
      </AlertDialog>
    </SettingsGroup>
  );
}

function countTools(server: McpServerInfo): string {
  return `${server.tools.length} ${server.tools.length === 1 ? "tool" : "tools"}`;
}

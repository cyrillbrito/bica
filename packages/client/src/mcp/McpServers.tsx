import { For, Show, createEffect, createSignal, untrack } from 'solid-js';

import { request } from '../socket/socket';
import Alert from '../ui/Alert';
import { Button } from '@bica/ui/button/Button';
import {
  SettingsCard,
  addRowClass,
  addTileClass,
} from '@bica/ui/settings-card/SettingsCard';
import { errorText } from '../ui/errors';
import { Input } from '@bica/ui/input/Input';
import { Textarea } from '@bica/ui/textarea/Textarea';
import { PlusIcon } from '@bica/ui/icons/icons';

type Server = {
  name: string;
  enabled: boolean;
  config: Record<string, unknown>;
  status: string;
  toolCount: number;
  error?: string;
};

const EXAMPLE = JSON.stringify(
  { command: 'npx', args: ['-y', '<package>'], env: {} },
  null,
  2,
);

export default function McpServers() {
  const [servers, setServers] = createSignal<Server[]>([], {
    name: 'mcpServers',
  });
  const [loaded, setLoaded] = createSignal(false, { name: 'mcpLoaded' });
  const [failed, setFailed] = createSignal<string | null>(null, {
    name: 'mcpError',
  });
  const [busy, setBusy] = createSignal<string | null>(null, {
    name: 'mcpBusy',
  });
  const [editing, setEditing] = createSignal(false, { name: 'mcpEditing' });
  const [original, setOriginal] = createSignal<string | null>(null, {
    name: 'mcpOriginal',
  });
  const [name, setName] = createSignal('', { name: 'mcpName' });
  const [config, setConfig] = createSignal(EXAMPLE, { name: 'mcpConfig' });
  const [confirm, setConfirm] = createSignal<{
    name: string;
    action: 'enable' | 'remove';
  } | null>(null, { name: 'mcpConfirm' });

  const [signIn, setSignIn] = createSignal<{
    name: string;
    authorizationUrl: string;
  } | null>(null, { name: 'mcpSignIn' });
  const [callback, setCallback] = createSignal('', { name: 'mcpCallback' });

  const refresh = async () => {
    const result = await request('mcp.list', {});
    setServers(result.servers);
    setLoaded(true);
  };
  const run = async (key: string, action: () => Promise<unknown>) => {
    if (busy()) return;
    setBusy(key);
    setFailed(null);
    try {
      await action();
      if (key !== 'refresh') await refresh();
    } catch (error) {
      setFailed(errorText(error));
    } finally {
      setBusy(null);
    }
  };
  createEffect(
    () => true,
    () => {
      void untrack(() => run('refresh', refresh));
    },
    { name: 'mcpInitialLoad' },
  );

  const edit = (server?: Server) => {
    setOriginal(server?.name ?? null);
    setName(server?.name ?? '');
    setConfig(server ? JSON.stringify(server.config, null, 2) : EXAMPLE);
    setConfirm(null);
    setFailed(null);
    setEditing(true);
  };
  const save = (event: SubmitEvent) => {
    event.preventDefault();
    const json = config();
    const serverName = name().trim();
    void run('save', async () => {
      const parsed: unknown = JSON.parse(json);
      if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
        throw new Error('Configuration must be a JSON object.');
      }
      await request('mcp.save', {
        name: serverName,
        config: parsed as Record<string, unknown>,
      });
      setEditing(false);
      setConfig(EXAMPLE);
    });
  };

  return (
    <SettingsCard
      title="MCP servers"
      description="Tools from MCP servers, local or remote. Turn on only servers you trust."
      aside={
        <Button
          size="xs"
          variant="secondary"
          loading={busy() === 'refresh'}
          disabled={!!busy() && busy() !== 'refresh'}
          onClick={() => void run('refresh', refresh)}
        >
          Refresh
        </Button>
      }
      footer="The agent calls MCP tools without asking first, unlike connected apps."
    >
      <Show when={loaded() && servers().length === 0}>
        <p class="px-3.5 py-3 text-meta text-muted">No servers yet.</p>
      </Show>
      <For each={servers()}>
        {(server) => (
          <div class="flex flex-col gap-2 px-3.5 py-3">
            <div class="flex min-w-0 flex-col gap-0.5">
              <span class="truncate font-medium" title={server.name}>
                {server.name}
              </span>
              <span class="text-meta text-muted">
                {server.enabled ? server.status : 'Off'} · {server.toolCount}{' '}
                {server.toolCount === 1 ? 'tool' : 'tools'}
              </span>
              <Show when={server.error}>
                {(message) => (
                  <p class="break-words text-meta text-danger-ink">
                    {message()}
                  </p>
                )}
              </Show>
            </div>
            <div class="flex flex-wrap gap-1">
              <Button
                size="xs"
                variant="secondary"
                disabled={!!busy()}
                onClick={() => edit(server)}
              >
                Edit
              </Button>
              <Button
                size="xs"
                variant="secondary"
                loading={busy() === `enable:${server.name}`}
                disabled={!!busy() && busy() !== `enable:${server.name}`}
                onClick={() => {
                  if (!server.enabled)
                    setConfirm({ name: server.name, action: 'enable' });
                  else
                    void run(`enable:${server.name}`, () =>
                      request('mcp.enable', {
                        name: server.name,
                        enabled: false,
                      }),
                    );
                }}
              >
                {server.enabled ? 'Turn off' : 'Turn on'}
              </Button>
              <Show when={server.enabled}>
                <Button
                  size="xs"
                  variant="secondary"
                  loading={busy() === `reconnect:${server.name}`}
                  disabled={!!busy() && busy() !== `reconnect:${server.name}`}
                  onClick={() =>
                    void run(`reconnect:${server.name}`, () =>
                      request('mcp.reconnect', { name: server.name }),
                    )
                  }
                >
                  Reconnect
                </Button>
              </Show>
              <Show
                when={
                  server.enabled &&
                  typeof server.config.url === 'string' &&
                  !Object.keys(
                    (server.config.headers as object | undefined) ?? {},
                  ).some((h) => h.toLowerCase() === 'authorization')
                }
              >
                <Button
                  size="xs"
                  variant="secondary"
                  loading={busy() === `signin:${server.name}`}
                  disabled={!!busy() && busy() !== `signin:${server.name}`}
                  onClick={() =>
                    void run(`signin:${server.name}`, async () => {
                      const result = await request('mcp.signIn', {
                        name: server.name,
                        redirectUrl: `${location.origin}/settings/tools`,
                      });
                      if (result.kind === 'redirect') {
                        setSignIn({
                          name: server.name,
                          authorizationUrl: result.authorizationUrl,
                        });
                        setCallback('');
                      } else setSignIn(null);
                    })
                  }
                >
                  Sign in
                </Button>
              </Show>
              <Button
                size="xs"
                variant="secondary"
                disabled={!!busy()}
                onClick={() =>
                  setConfirm({ name: server.name, action: 'remove' })
                }
              >
                Remove
              </Button>
            </div>
            <Show when={signIn()?.name === server.name}>
              <form
                class="flex min-w-0 flex-col gap-2 rounded-lg bg-well p-3"
                onSubmit={(event) => {
                  event.preventDefault();
                  void run(`complete:${server.name}`, async () => {
                    await request('mcp.completeSignIn', {
                      name: server.name,
                      url: callback().trim(),
                    });
                    setSignIn(null);
                    setCallback('');
                  });
                }}
              >
                <a
                  class="text-meta underline"
                  href={signIn()?.authorizationUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  Open the sign-in page
                </a>
                <label class="flex min-w-0 flex-col gap-1 text-meta">
                  After signing in, paste the full URL of the page you land on.
                  <Input
                    size="small"
                    type="url"
                    required
                    value={callback()}
                    autocomplete="off"
                    onValueChange={(value: string) => setCallback(value)}
                  />
                </label>
                <div class="flex flex-wrap gap-1">
                  <Button
                    size="xs"
                    variant="secondary"
                    type="submit"
                    loading={busy() === `complete:${server.name}`}
                    disabled={
                      !callback().trim() ||
                      (!!busy() && busy() !== `complete:${server.name}`)
                    }
                  >
                    Complete sign-in
                  </Button>
                  <Button
                    size="xs"
                    variant="secondary"
                    disabled={!!busy()}
                    onClick={() => {
                      setSignIn(null);
                      setCallback('');
                    }}
                  >
                    Cancel
                  </Button>
                </div>
              </form>
            </Show>
            <Show when={confirm()?.name === server.name}>
              <div class="flex flex-col gap-2 rounded-lg bg-well p-3">
                <p class="text-meta">
                  {confirm()?.action === 'enable'
                    ? 'A local server runs on this machine as you, with its saved credentials, and the agent calls its tools without asking.'
                    : 'Remove this server and its configuration? This can’t be undone.'}
                </p>
                <div class="flex flex-wrap gap-1">
                  <Button
                    size="xs"
                    variant="secondary"
                    loading={busy() === `confirm:${server.name}`}
                    disabled={!!busy() && busy() !== `confirm:${server.name}`}
                    onClick={() => {
                      const action = confirm()?.action;
                      void run(`confirm:${server.name}`, async () => {
                        if (action === 'enable')
                          await request('mcp.enable', {
                            name: server.name,
                            enabled: true,
                          });
                        else await request('mcp.remove', { name: server.name });
                        setConfirm(null);
                      });
                    }}
                  >
                    {confirm()?.action === 'enable'
                      ? 'Trust and turn on'
                      : 'Remove server'}
                  </Button>
                  <Button
                    size="xs"
                    variant="secondary"
                    disabled={!!busy()}
                    onClick={() => setConfirm(null)}
                  >
                    Cancel
                  </Button>
                </div>
              </div>
            </Show>
          </div>
        )}
      </For>
      <Show
        when={editing()}
        fallback={
          <button
            type="button"
            disabled={!!busy()}
            onClick={() => edit()}
            class={addRowClass}
          >
            <span class={addTileClass} aria-hidden="true">
              <PlusIcon />
            </span>
            Add server
          </button>
        }
      >
        <form class="flex flex-col gap-3 px-3.5 py-3" onSubmit={save}>
          <label class="flex flex-col gap-1 text-meta">
            Name
            <Input
              size="small"
              value={name()}
              required
              disabled={original() !== null || !!busy()}
              onValueChange={(value: string) => setName(value)}
              autocomplete="off"
            />
          </label>
          <label class="flex min-w-0 flex-col gap-1 text-meta">
            Configuration (JSON)
            <Textarea
              autoResize
              class="w-full [&_textarea]:max-h-96 [&_textarea]:min-h-40 [&_textarea]:font-mono [&_textarea]:text-code"
              value={config()}
              required
              disabled={!!busy()}
              spellcheck={false}
              onValueChange={(value: string) => setConfig(value)}
            />
          </label>
          <p class="text-meta text-muted">
            The same entry other MCP clients use: command, args, env, and cwd
            for a local program, or url and headers for a remote one. Write
            secrets as ${'{'}VARIABLE{'}'} to read them from Bica's environment,
            and leave &lt;redacted&gt; values as they are to keep saved ones.
            Saving turns the server off until you turn it on again.
          </p>
          <div class="flex flex-wrap gap-1">
            <Button
              size="xs"
              type="submit"
              variant="soft"
              loading={busy() === 'save'}
              disabled={!name().trim() || (!!busy() && busy() !== 'save')}
            >
              Save
            </Button>
            <Button
              size="xs"
              variant="secondary"
              disabled={!!busy()}
              onClick={() => {
                setEditing(false);
                setConfig(EXAMPLE);
              }}
            >
              Cancel
            </Button>
          </div>
        </form>
      </Show>
      <Show when={failed()}>
        {(message) => (
          <div class="p-2">
            <Alert>{message()}</Alert>
          </div>
        )}
      </Show>
    </SettingsCard>
  );
}

import { useLocation, useNavigate } from '@solidjs/router';
import { For, Show, createSignal, onSettled, untrack } from 'solid-js';

import type { McpServerInfo } from '@bica/shared/protocol';
import { Button } from '@bica/ui/button/Button';
import { confirmAction } from '@bica/ui/confirm/Confirm';
import { ExternalIcon, PlusIcon } from '@bica/ui/icons/icons';
import { Field, FieldLabel } from '@bica/ui/field/Field';
import { Input } from '@bica/ui/input/Input';
import {
  SettingsCard,
  addRowClass,
  addTileClass,
} from '@bica/ui/settings-card/SettingsCard';
import { Switch } from '@bica/ui/switch/Switch';
import { Textarea } from '@bica/ui/textarea/Textarea';
import { toast } from '@bica/ui/toast/Toast';
import { request, useTopic } from '../socket/socket';
import Alert from '../ui/Alert';
import { errorText } from '../ui/errors';

const EXAMPLE = { command: 'npx', args: ['-y', '<package>'], env: {} };

const STATUS: Record<McpServerInfo['status'], string> = {
  off: 'Off',
  connecting: 'Connecting…',
  connected: 'Connected',
  signIn: 'Needs you to sign in',
  failed: 'Not connected',
};

type Editing = { name: string; config: object };

/** Settings → Tools → MCP servers: one row each, and Add server for more. */
export default function McpServers() {
  const servers = useTopic('mcp', () => ({}));
  const location = useLocation();
  const navigate = useNavigate();
  const [editing, setEditing] = createSignal<Editing | null>(null, {
    name: 'mcpEditing',
  });

  // A server's sign-in page sends the browser back here, with its answer.
  onSettled(() => {
    const query = new URLSearchParams(location.search);
    if (!query.has('state')) return;
    request('mcp.finishSignIn', { url: window.location.href }).then(
      undefined,
      toast.error,
    );
    navigate(location.pathname, { replace: true });
  });

  const edit = (name: string) =>
    request('mcp.config', { name }).then(
      (config) => setEditing({ name, config }),
      toast.error,
    );

  return (
    <SettingsCard
      title="MCP servers"
      description="Tools from programs on your dev machine, or from services such as Figma."
      footer="The agent calls their tools without asking first, unlike connected apps."
    >
      <For each={servers()} keyed={(s) => s.name}>
        {(server) => (
          <Row server={server()} onEdit={() => void edit(server().name)} />
        )}
      </For>
      <Show
        when={editing()}
        keyed
        fallback={
          <button
            type="button"
            onClick={() => setEditing({ name: '', config: EXAMPLE })}
            class={addRowClass}
          >
            <span class={addTileClass} aria-hidden="true">
              <PlusIcon />
            </span>
            Add server
          </button>
        }
      >
        {(server) => <Editor {...server} onClose={() => setEditing(null)} />}
      </Show>
    </SettingsCard>
  );
}

function Row(props: { server: McpServerInfo; onEdit: () => void }) {
  const [page, setPage] = createSignal<string | null>(null, {
    name: 'mcpSignInPage',
  });
  const name = () => props.server.name;
  const on = () => props.server.status !== 'off';

  // The page opens in the click that asked for it. Where the browser blocks
  // that, the link stays.
  const signIn = async () => {
    try {
      const url = await request('mcp.signIn', {
        name: name(),
        redirectUrl: `${window.location.origin}/settings/tools`,
      });
      setPage(url);
      if (url) window.open(url, '_blank', 'noopener');
    } catch (error) {
      toast.error(error);
    }
  };
  const remove = async () => {
    const yes = await confirmAction({
      title: 'Remove server?',
      message: `${name()}'s configuration and sign-in are deleted.`,
      action: 'Remove',
    });
    if (yes) await request('mcp.remove', { name: name() }).catch(toast.error);
  };

  return (
    <div class="flex flex-col gap-2 px-3.5 py-3">
      <div class="flex items-center gap-3">
        <span class="flex min-w-0 flex-1 flex-col">
          <span class="truncate font-medium">{name()}</span>
          <span class="text-meta text-muted">
            {props.server.status === 'connected'
              ? `${props.server.tools} ${props.server.tools === 1 ? 'tool' : 'tools'}`
              : STATUS[props.server.status]}
          </span>
        </span>
        <Switch
          aria-label={`Use ${name()}`}
          checked={on()}
          onCheckedChange={(enabled) =>
            void request('mcp.enable', { name: name(), enabled }).catch(
              toast.error,
            )
          }
        />
      </div>
      <Show when={props.server.status === 'failed' && props.server.error}>
        {(error) => (
          <p class="text-meta whitespace-pre-wrap text-danger-ink [overflow-wrap:anywhere]">
            {error()}
          </p>
        )}
      </Show>
      <div class="flex flex-wrap items-center gap-1">
        <Show when={props.server.status === 'signIn'}>
          <Button size="xs" variant="soft" onClick={() => void signIn()}>
            Sign in
          </Button>
          <Show when={page()}>
            {(url) => (
              <a
                class="inline-flex items-center gap-1 px-1 text-meta text-accent-ink underline-offset-2 hover:underline"
                href={url()}
                target="_blank"
                rel="noopener noreferrer"
              >
                Open the sign-in page
                <ExternalIcon />
              </a>
            )}
          </Show>
        </Show>
        <Show when={on()}>
          <Button
            size="xs"
            variant="secondary"
            onClick={() =>
              void request('mcp.reconnect', { name: name() }).catch(toast.error)
            }
          >
            Reconnect
          </Button>
        </Show>
        <Button size="xs" variant="secondary" onClick={() => props.onEdit()}>
          Edit
        </Button>
        <Button size="xs" variant="secondary" onClick={() => void remove()}>
          Remove
        </Button>
      </div>
    </div>
  );
}

/** Adds a server, or edits the one named. */
function Editor(props: Editing & { onClose: () => void }) {
  const start = untrack(() => ({ name: props.name, config: props.config }));
  const [name, setName] = createSignal(start.name, { name: 'mcpName' });
  const [json, setJson] = createSignal(JSON.stringify(start.config, null, 2), {
    name: 'mcpConfig',
  });
  const [failed, setFailed] = createSignal<string | null>(null, {
    name: 'mcpError',
  });
  const save = async (event: SubmitEvent) => {
    event.preventDefault();
    try {
      await request('mcp.save', {
        name: name().trim(),
        config: JSON.parse(json()),
      });
      props.onClose();
    } catch (error) {
      setFailed(errorText(error));
    }
  };
  return (
    <form
      class="flex flex-col gap-3 px-3.5 py-3"
      onSubmit={(event) => void save(event)}
    >
      <Field>
        <FieldLabel>Name</FieldLabel>
        <Input
          value={name()}
          required
          disabled={start.name !== ''}
          onValueChange={(value: string) => setName(value)}
          autocomplete="off"
        />
      </Field>
      <Field>
        <FieldLabel>Configuration (JSON)</FieldLabel>
        <Textarea
          autoResize
          class="w-full [&_textarea]:max-h-96 [&_textarea]:min-h-40 [&_textarea]:font-mono [&_textarea]:text-code"
          value={json()}
          required
          spellcheck={false}
          onValueChange={(value: string) => setJson(value)}
        />
      </Field>
      <p class="text-meta text-muted">
        The entry from the server's README: a command to run, or a url and
        headers. {'${NAME}'} reads a variable from Bica's environment. Add only
        servers you trust: a command runs on your dev machine as you.
      </p>
      <Show when={failed()}>{(message) => <Alert>{message()}</Alert>}</Show>
      <div class="flex flex-wrap justify-end gap-2">
        <Button
          size="small"
          variant="secondary"
          onClick={() => props.onClose()}
        >
          Cancel
        </Button>
        <Button size="small" type="submit" variant="soft">
          Save and turn on
        </Button>
      </div>
    </form>
  );
}

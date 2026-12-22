import { For, Show, createMemo, createSignal } from 'solid-js';

import type { PostedForms } from '@bica/shared/requests';
import { Button } from '@bica/ui/button/Button';
import { FormIcon } from '@bica/ui/icons/icons';
import { Strip } from '@bica/ui/strip/Strip';
import QuestionCard from '../sessions/QuestionCard';
import { answerForm, dismissForm, requestCardId } from './requests';

/**
 * On the composer's tray while posted forms wait (docs/requests.md): they
 * stay open through runs and notes, so their cards may be far up the
 * transcript, or not loaded at all. Show scrolls to the oldest one's card,
 * or opens the forms right here when their cards aren't in the page.
 */
export default function OpenForms(props: {
  session: string;
  forms: PostedForms['forms'] | undefined;
}) {
  const open = createMemo(
    () =>
      Object.entries(props.forms ?? {})
        .filter(([, f]) => f.open)
        .toSorted(([, a], [, b]) => a.at - b.at),
    { name: 'openForms' },
  );
  const [expanded, setExpanded] = createSignal(false, {
    name: 'openFormsExpanded',
  });

  const label = () => {
    const list = open();
    if (list.length !== 1) return `${list.length} open forms`;
    const [, form] = list[0]!;
    return `Open form: ${form.title || form.questions[0]?.question || 'untitled'}`;
  };

  const show = () => {
    if (expanded()) return setExpanded(false);
    const card = open()
      .map(([call]) => document.getElementById(requestCardId(call)))
      .find(Boolean);
    if (!card) return setExpanded(true);
    card.scrollIntoView({ block: 'center', behavior: 'smooth' });
    card.querySelector<HTMLElement>('input, textarea, button')?.focus({
      preventScroll: true,
    });
  };

  return (
    <Show when={open().length}>
      <Strip
        tone="accent"
        icon={<FormIcon />}
        label={label()}
        action={
          <Button size="xs" variant="ghost" onClick={show}>
            {expanded() ? 'Hide' : 'Show'}
          </Button>
        }
      />
      <Show when={expanded()}>
        <div class="flex max-h-[50vh] flex-col gap-3 overflow-y-auto pb-2">
          <For each={open()} keyed={([call]) => call}>
            {(entry) => (
              <QuestionCard
                questions={entry()[1].questions}
                title={entry()[1].title}
                posted
                open
                onAnswer={(answers, secrets) =>
                  answerForm(props.session, entry()[0], answers, secrets)
                }
                onDismiss={() => dismissForm(props.session, entry()[0])}
              />
            )}
          </For>
        </div>
      </Show>
    </Show>
  );
}

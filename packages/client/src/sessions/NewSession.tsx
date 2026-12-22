import type { WorkspaceRef } from '@bica/shared/protocol';
import { Show } from 'solid-js';

import NewSessionForm from './NewSessionForm';
import Starters from './Starters';
import TopBar from '../app/TopBar';

const HEADINGS = [
  'What are we building?',
  'What should we ship today?',
  'What needs fixing?',
  'Where do we start?',
];

/**
 * A new session: a plain heading over the composer, right on the page,
 * with the project and folder under it.
 * Home and a workspace page with nothing open both show it; `at` is the
 * workspace page's folder.
 */
export default function NewSession(props: {
  at?: WorkspaceRef;
  // Offer a few first prompts while there are no sessions.
  starters?: boolean;
}) {
  const heading = HEADINGS[Math.floor(Math.random() * HEADINGS.length)];
  return (
    <>
      <TopBar bare />
      <div class="chat-column flex flex-1 flex-col justify-center gap-6 pb-[15vh]">
        <h1 class="text-center text-display font-medium">{heading}</h1>
        <NewSessionForm at={props.at} />
        <Show when={props.starters}>
          <Starters />
        </Show>
      </div>
    </>
  );
}

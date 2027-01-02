import type { WorkspaceRef } from '@bica/shared/protocol';

import NewSessionForm from './NewSessionForm';

const HEADINGS = [
  'What are we building?',
  'What should we ship today?',
  'What needs fixing?',
  'Where do we start?',
  "What's brewing?",
  "Coffee's on. What's first?",
  'Fresh cup, fresh branch',
  'One espresso, one bug',
  'What broke this time?',
  'Which bug goes first?',
  "What's next on the list?",
  'What have you been putting off?',
  'Big idea or quick fix?',
  'What would you build today?',
  'What are we untangling?',
  'Got a hunch? Try it',
  'What should exist by lunch?',
  "What's the plan?",
  'Ready when you are',
  'Pick something fun',
];

/**
 * A new session: a plain heading over the composer, right on the page,
 * with the project and folder under it.
 * Home and a workspace page with nothing open both show it; `at` is the
 * workspace page's folder.
 */
export default function NewSession(props: { at?: WorkspaceRef }) {
  const heading = HEADINGS[Math.floor(Math.random() * HEADINGS.length)];
  return (
    <div class="chat-column flex flex-1 flex-col justify-center gap-6 pb-[15vh]">
      <h1 class="text-center text-display font-medium">{heading}</h1>
      <NewSessionForm at={props.at} />
    </div>
  );
}

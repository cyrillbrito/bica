import { Show } from 'solid-js';

import TopBar from '../app/TopBar';
import Board from '../app/next/Board';
import NewSessionForm from '../sessions/NewSessionForm';
import { isNext } from '../app/next/mode';

const HEADINGS = [
  'What are we building?',
  'What are we brewing?',
  'What should we ship today?',
  'Fresh espresso, fresh idea?',
  'What needs fixing?',
  'One more shot?',
  'What’s on the menu?',
  'Got a bug for me?',
  'Where do we start?',
  'What are we breaking today?',
  'Pull a shot, push a branch?',
  'What’s next?',
];

export default function Home() {
  const heading = HEADINGS[Math.floor(Math.random() * HEADINGS.length)];
  return (
    <Show when={!isNext()} fallback={<Board />}>
      <TopBar />
      <div class="chat-column flex flex-1 flex-col justify-center gap-8 pb-[15vh]">
        <h1 class="text-center font-reading text-greeting font-medium tracking-tight">
          {heading}
        </h1>
        <NewSessionForm />
      </div>
    </Show>
  );
}

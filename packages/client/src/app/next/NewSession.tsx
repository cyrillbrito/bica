import NewSessionForm from '../../sessions/NewSessionForm';
import NextTopBar from './NextTopBar';

const HEADINGS = [
  'What are we building?',
  'What should we ship today?',
  'What needs fixing?',
  'Where do we start?',
];

/**
 * A new session, as BoardUI's AI chat opens an empty one: a plain heading
 * over the composer, right on the page, with the project and folder under it.
 */
export default function NewSession() {
  const heading = HEADINGS[Math.floor(Math.random() * HEADINGS.length)];
  return (
    <>
      <NextTopBar bare />
      <div class="chat-column flex flex-1 flex-col justify-center gap-6 pb-[15vh]">
        <h1 class="text-center text-title-1-medium">{heading}</h1>
        <NewSessionForm />
      </div>
    </>
  );
}

import QuestionCard from '@client/sessions/QuestionCard';
import { mount } from './mount';

// Answers stay on the page: nothing is sent anywhere, secrets included.
export default (host: HTMLElement) =>
  mount(host, () => (
    <div class="max-w-xl">
      <QuestionCard
        open
        posted
        title="Checkout setup"
        onAnswer={(answers) => {
          console.log('Answers:', answers);
          return Promise.resolve();
        }}
        onDismiss={() => Promise.resolve()}
        questions={[
          {
            header: 'Storage',
            question: 'Where should the drafts be kept?',
            options: [
              {
                label: 'SQLite (Recommended)',
                description: 'Next to the sessions, backed up with them.',
              },
              {
                label: 'Files',
                description: 'One Markdown file per draft in the worktree.',
              },
            ],
          },
          {
            header: 'Stripe key',
            question: 'Which Stripe test key should checkout use?',
            type: 'secret',
            name: 'STRIPE_SECRET_KEY',
            options: [],
            placeholder: 'sk_test_…',
          },
        ]}
      />
    </div>
  ));

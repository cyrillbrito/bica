// One BoardUI story in one theme: reference/?theme=dark#checkbox-states,
// the same slug and layout as the playground's frame.html, so compare.ts
// and the playground's BoardUI column can set them side by side.
import '@fontsource-variable/inter';
import './reference.css';
import { useEffect, useState, type ReactElement } from 'react';
import { createRoot } from 'react-dom/client';

const modules = import.meta.glob<Record<string, unknown>>(
  '../stories/**/*.reference.tsx',
  {
    eager: true,
  },
);
const stories = new Map<string, () => ReactElement>();
for (const [path, exports] of Object.entries(modules)) {
  const component = path.replace(/^.*\/|\.reference\.tsx$/g, '');
  for (const [key, render] of Object.entries(exports)) {
    if (typeof render !== 'function') continue;
    const name = key.replace(/(?<=[a-z])(?=[A-Z])/g, ' ');
    const slug = `${component}-${name}`
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-');
    stories.set(slug, render as () => ReactElement);
  }
}

const theme = new URLSearchParams(location.search).get('theme') ?? 'light';
document.documentElement.classList.toggle('dark', theme === 'dark');

function App() {
  const [slug, setSlug] = useState(location.hash.slice(1));
  useEffect(() => {
    const onHash = () => setSlug(location.hash.slice(1));
    addEventListener('hashchange', onHash);
    return () => removeEventListener('hashchange', onHash);
  }, []);
  const Story = stories.get(slug);
  return (
    <div className="grid min-h-dvh place-items-center p-6 font-sans text-body-regular text-text-primary">
      {Story ? (
        <Story key={slug} />
      ) : (
        <p className="text-text-secondary">BoardUI has no such story</p>
      )}
    </div>
  );
}

createRoot(document.getElementById('app')!).render(<App />);

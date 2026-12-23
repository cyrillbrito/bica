import { BICA_HOME, dataPath } from '../storage';
import { mkdir, readdir, readFile, writeFile } from 'node:fs/promises';
import { homedir } from 'node:os';
import { dirname, join } from 'node:path';
import artifacts from '../artifacts/SKILL.md' with { type: 'text' };

// Agent Skills (https://agentskills.io): folders holding a SKILL.md with a
// name and description. Only those two go into the instructions; the agent
// reads the file itself when a task matches, so unused skills cost little.

export interface Skill {
  name: string;
  description: string;
  path: string;
}

// Skills that ship with Bica, by folder name. The agent reads a skill with
// its own tools, which need a real file, and the `bica` binary holds these
// only in memory, so each start writes them to the data folder, with the
// folders they name filled in.
const BUNDLED: Record<string, string> = {
  artifacts: artifacts.replaceAll('{{artifacts}}', dataPath('artifacts')),
};
const BUNDLED_DIR = dataPath('bundled-skills');

export async function installBundledSkills() {
  for (const [name, text] of Object.entries(BUNDLED)) {
    const path = join(BUNDLED_DIR, name, 'SKILL.md');
    if ((await readFile(path, 'utf8').catch(() => null)) === text) continue;
    await mkdir(dirname(path), { recursive: true });
    await writeFile(path, text);
  }
}

/**
 * Earlier folders win when two skills share a name: project over user, and
 * both over Bica's own, so a skill of the same name replaces it.
 */
function skillDirs(cwd: string) {
  const home = homedir();
  return [
    join(cwd, '.agents/skills'),
    join(cwd, '.claude/skills'),
    join(cwd, '.bica/skills'),
    join(home, '.agents/skills'),
    join(home, '.claude/skills'),
    join(BICA_HOME, 'skills'),
    BUNDLED_DIR,
  ];
}

/** The keys of a SKILL.md frontmatter block; block scalars (`>`, `|`) are folded to one line. */
function frontmatter(text: string) {
  const match = text.match(/^---\r?\n([\s\S]*?)\r?\n---/);
  const fields: Record<string, string> = {};
  if (!match) return fields;
  let key: string | null = null;
  for (const line of match[1].split(/\r?\n/)) {
    const field = line.match(/^([\w-]+):\s*(.*)$/);
    if (field) {
      key = field[1];
      fields[key] = /^[>|][-+]?$/.test(field[2]) ? '' : field[2];
    } else if (key && /^\s/.test(line)) {
      fields[key] = `${fields[key]} ${line.trim()}`.trim();
    }
  }
  for (const [k, v] of Object.entries(fields))
    fields[k] = v.replace(/^(['"])(.*)\1$/, '$2');
  return fields;
}

async function readSkill(path: string): Promise<Skill | null> {
  const text = await readFile(path, 'utf8').catch(() => null);
  if (!text) return null;
  const fields = frontmatter(text);
  // The user invokes these by name; the model never picks them.
  if (fields['disable-model-invocation'] === 'true') return null;
  if (!fields.name || !fields.description) return null;
  return { name: fields.name, description: fields.description, path };
}

/** The skills visible to a session working in `cwd`. Re-read each prompt, so edits apply live. */
async function findSkills(cwd: string): Promise<Skill[]> {
  const found = await Promise.all(
    skillDirs(cwd).map(async (dir) => {
      const entries = await readdir(dir).catch(() => []);
      return Promise.all(
        entries.map((entry) => readSkill(join(dir, entry, 'SKILL.md'))),
      );
    }),
  );
  const byName = new Map<string, Skill>();
  for (const skill of found.flat())
    if (skill && !byName.has(skill.name)) byName.set(skill.name, skill);
  return [...byName.values()];
}

function escape(s: string) {
  return s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

/** The skills section of the instructions, or null when there are none. */
export async function skillsSection(cwd: string) {
  const skills = await findSkills(cwd);
  if (!skills.length) return null;
  const list = skills
    .map(
      (s) =>
        `<skill name="${escape(s.name)}" path="${escape(s.path)}">${escape(s.description)}</skill>`,
    )
    .join('\n');
  return `Instructions for specific tasks. When a task matches a description, read that skill's file first, and again once it is gone from your context. Paths in it are relative to its folder.

${list}`;
}

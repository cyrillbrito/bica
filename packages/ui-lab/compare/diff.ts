// Turns two measurements, BoardUI's and ours, into a list of differences,
// each with an id that parts.ts's `accept` patterns match.
import type { Items, Paint, Values } from './measure.ts';

export type Difference = { id: string; text: string };

function same(a: unknown, b: unknown, tol: number) {
  return typeof a === 'number' && typeof b === 'number'
    ? Math.abs(a - b) <= tol
    : String(a) === String(b);
}

/** The parts named in parts.ts, item by item. `matches` lists the values that agree. */
export function diffItems(ref: Items, ours: Items, tol: number) {
  const differences: Difference[] = [];
  const matches: string[] = [];
  if (ref.length !== ours.length)
    differences.push({
      id: 'items',
      text: `items: ${ref.length} in BoardUI, ${ours.length} in ours`,
    });
  for (let i = 0; i < Math.max(ref.length, ours.length); i++) {
    const a = ref[i] ?? {};
    const b = ours[i] ?? {};
    for (const part of new Set([...Object.keys(a), ...Object.keys(b)])) {
      if (!a[part] || !b[part]) {
        if (ref[i] && ours[i])
          differences.push({
            id: `[${i}] ${part}`,
            text: `[${i}] ${part}: only in ${a[part] ? 'BoardUI' : 'ours'}`,
          });
        continue;
      }
      for (const key of new Set([
        ...Object.keys(a[part]),
        ...Object.keys(b[part]),
      ])) {
        const va = a[part][key];
        const vb = b[part][key];
        const line = `[${i}] ${part}.${key}: ref ${va ?? '-'}  ours ${vb ?? '-'}`;
        if (same(va, vb, tol)) matches.push(line);
        else differences.push({ id: `[${i}] ${part}.${key}`, text: line });
      }
    }
  }
  return { differences, matches };
}

function overlap(a: Paint, b: Paint) {
  const w = Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x);
  const h = Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y);
  if (w <= 0 || h <= 0) return 0;
  return (w * h) / (a.w * a.h + b.w * b.h - w * h);
}

/**
 * Everything else that paints, paired by where it sits on screen, since the
 * two trees differ but the pixels shouldn't. Unpaired ones are reported
 * too: something BoardUI draws that ours doesn't, or the other way.
 */
export function diffPaint(ref: Paint[], ours: Paint[], tol: number) {
  const pairs: [number, number, number][] = [];
  ref.forEach((a, i) =>
    ours.forEach((b, j) => {
      if (a.kind !== b.kind) return;
      const score = overlap(a, b);
      if (score >= 0.6) pairs.push([score, i, j]);
    }),
  );
  pairs.sort((p, q) => q[0] - p[0]);
  const usedRef = new Set<number>();
  const usedOurs = new Set<number>();
  const matched: [Paint, Paint][] = [];
  for (const [, i, j] of pairs) {
    if (usedRef.has(i) || usedOurs.has(j)) continue;
    usedRef.add(i);
    usedOurs.add(j);
    matched.push([ref[i], ours[j]]);
  }
  // Labels repeat (three "Rest" boxes), so number the repeats in screen order.
  const seen = new Map<string, number>();
  const name = (p: Paint) => {
    const n = (seen.get(p.label) ?? 0) + 1;
    seen.set(p.label, n);
    return n > 1 ? `${p.label} #${n}` : p.label;
  };
  const geometry = (p: Paint): Values => ({ w: p.w, h: p.h, x: p.x, y: p.y });
  const differences: Difference[] = [];
  const all = [
    ...matched.map(([a, b]) => ({ a, b, at: b })),
    ...ref
      .filter((_, i) => !usedRef.has(i))
      .map((a) => ({ a, b: undefined, at: a })),
    ...ours
      .filter((_, j) => !usedOurs.has(j))
      .map((b) => ({ a: undefined, b, at: b })),
  ].sort((p, q) => p.at.y - q.at.y || p.at.x - q.at.x);
  for (const { a, b, at } of all) {
    const label = `paint ${name(at)}`;
    if (!a || !b) {
      const p = (a ?? b)!;
      differences.push({
        id: `${label}`,
        text: `${label}: only in ${a ? 'BoardUI' : 'ours'}, ${p.w}×${p.h} at ${p.x},${p.y}`,
      });
      continue;
    }
    const va = { ...geometry(a), ...a.values };
    const vb = { ...geometry(b), ...b.values };
    for (const key of new Set([...Object.keys(va), ...Object.keys(vb)]))
      if (!same(va[key], vb[key], tol))
        differences.push({
          id: `${label}.${key}`,
          text: `${label}.${key}: ref ${va[key] ?? '-'}  ours ${vb[key] ?? '-'}`,
        });
  }
  return differences;
}

/** The accessibility trees, line by line, as Playwright's ARIA snapshot writes them. */
export function diffAria(ref: string, ours: string) {
  const a = ref.split('\n');
  const b = ours.split('\n');
  // Longest common subsequence, then walk it for the lines each side adds.
  const lcs = Array.from({ length: a.length + 1 }, () =>
    Array.from({ length: b.length + 1 }, () => 0),
  );
  for (let i = a.length - 1; i >= 0; i--)
    for (let j = b.length - 1; j >= 0; j--)
      lcs[i][j] =
        a[i] === b[j]
          ? lcs[i + 1][j + 1] + 1
          : Math.max(lcs[i + 1][j], lcs[i][j + 1]);
  const differences: Difference[] = [];
  let i = 0;
  let j = 0;
  const add = (sign: '-' | '+', line: string) => {
    const id = `aria ${sign} ${line.trim().replace(/^- /, '')}`;
    differences.push({ id, text: `aria ${sign} ${line}` });
  };
  while (i < a.length || j < b.length) {
    if (i < a.length && j < b.length && a[i] === b[j]) {
      i++;
      j++;
    } else if (
      j < b.length &&
      (i === a.length || lcs[i][j + 1] >= lcs[i + 1][j])
    )
      add('+', b[j++]);
    else add('-', a[i++]);
  }
  return differences;
}

function pattern(glob: string) {
  const escaped = glob
    .replace(/[.+?^${}()|[\]\\]/g, '\\$&')
    .replace(/\*/g, '.*');
  return new RegExp(`^${escaped}$`);
}

/**
 * Splits differences into the ones parts.ts accepts and the rest. A pattern
 * matches the id or the whole line with its values, each with or without
 * its theme and size, and with or without its item number. `stale` lists
 * patterns that matched nothing.
 */
export function applyAccept(
  differences: Difference[],
  accept: Record<string, string> = {},
  everywhere: Record<string, string> = {},
) {
  const patterns = [
    ...Object.keys(accept).map((key) => ({ key, re: pattern(key) })),
    ...Object.keys(everywhere).map((key) => ({ key: '', re: pattern(key) })),
  ];
  const used = new Set<string>();
  const open = differences.filter(({ id, text }) => {
    const forms = [id, text].flatMap((line) => {
      const bare = line.replace(/^\S+-\S+ /, '');
      return [line, bare, bare.replace(/^\[\d+\] /, '')];
    });
    const hit = patterns.find(({ re }) => forms.some((f) => re.test(f)));
    if (hit) used.add(hit.key);
    return !hit;
  });
  return {
    open,
    stale: patterns
      .map(({ key }) => key)
      .filter((key) => key && !used.has(key)),
  };
}

const TABS = new Set(['review', 'words', 'progress', 'studio']);

export const pathOf = (hash: string) => hash.replace(/^#/, '').split('?')[0].replace(/\/+$/, '') || '/';

/** Where back leads when there is no usable history. Undefined means the root. */
export function parentOf(hash: string): string | undefined {
  const [name, id] = pathOf(hash).split('/').filter(Boolean);
  if (!name) return undefined;
  if ((name === 'read' || name === 'check') && id) return `/book/${id}`;
  if (name === 'studio' && id) return '/studio';
  return '/';
}

export type BackStep = { kind: 'exit' } | { kind: 'history' } | { kind: 'replace'; to: string };

/**
 * Decide what the system back action does. Top-level tabs return to the library, and
 * history is followed only when it doesn't loop between a book, its reader, and its check.
 */
export function backStep(stack: string[], canGoBack: boolean): BackStep {
  const cur = stack.at(-1) ?? '';
  const parent = parentOf(cur);
  if (!parent) return { kind: 'exit' };
  const [name, id] = pathOf(cur).split('/').filter(Boolean);
  if (TABS.has(name) && !id) return { kind: 'replace', to: '/' };
  const prev = stack.at(-2);
  if (!canGoBack || prev === undefined) return { kind: 'replace', to: parent };
  const [pname, pid] = pathOf(prev).split('/').filter(Boolean);
  const sameBook = pid === id && ['book', 'read', 'check'].includes(name);
  if (sameBook && (pname === 'read' || pname === 'check')) return { kind: 'replace', to: parent };
  if (name === 'studio' && pname === 'studio' && pid === 'new') return { kind: 'replace', to: parent };
  return { kind: 'history' };
}

/** Track hash history, since the web app navigates by assigning location.hash. */
export class NavStack {
  stack: string[];
  private pending?: 'back' | 'replace';
  constructor(start: string) {
    this.stack = [start];
  }
  expect(kind: 'back' | 'replace') {
    this.pending = kind;
  }
  moved(hash: string) {
    if (this.pending === 'back') {
      this.stack.pop();
      if (this.stack.at(-1) !== hash) this.stack = [hash];
    } else if (this.pending === 'replace') {
      this.stack.pop();
      // Returning to an earlier entry unwinds to it.
      const i = this.stack.findLastIndex((h) => pathOf(h) === pathOf(hash));
      if (i >= 0) this.stack.length = i;
      this.stack.push(hash);
    } else if (this.stack.at(-1) !== hash) {
      this.stack.push(hash);
    }
    this.pending = undefined;
  }
}

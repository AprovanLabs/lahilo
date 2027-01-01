import type { FlatPassage } from './book';

export type Page = { start: number; end: number }; // [start, end)

/** Group passages into pages that fit a character budget, preferring paragraph boundaries. */
export function paginate(ps: FlatPassage[], budget: number, withTr = false): Page[] {
  const cost = (p: FlatPassage, i: number) => {
    const len = p.text.length + (withTr ? (p.tr?.length ?? 0) * 0.8 + 40 : 0);
    const breaks = (p.text.match(/\n/g)?.length ?? 0) * 40;
    return len + breaks + (i > 0 && ps[i - 1].para !== p.para ? 60 : 0);
  };
  const pages: Page[] = [];
  let start = 0;
  let used = 0;
  for (let i = 0; i < ps.length; i++) {
    const c = cost(ps[i], i);
    if (i > start && used + c > budget) {
      // Back up to the start of this paragraph when that leaves a reasonably full page.
      let cut = i;
      if (ps[i].para === ps[i - 1].para) {
        let j = i;
        while (j > start && ps[j - 1].para === ps[i].para) j--;
        if (j > start) {
          const before = ps.slice(start, j).reduce((n, p, k) => n + cost(p, start + k), 0);
          if (before > budget * 0.55) cut = j;
        }
      }
      pages.push({ start, end: cut });
      start = cut;
      used = ps.slice(cut, i).reduce((n, p, k) => n + cost(p, cut + k), 0);
    }
    used += c;
  }
  if (ps.length) pages.push({ start, end: ps.length });
  return pages;
}

export const pageOf = (pages: Page[], passage: number) => {
  const i = pages.findIndex((p) => passage < p.end);
  return i < 0 ? Math.max(0, pages.length - 1) : i;
};

/** Characters that comfortably fit the reading area. */
export function pageBudget(width: number, height: number, fontSize: number) {
  const colWidth = Math.min(width - 40, 680);
  const perLine = colWidth / (fontSize * 0.5);
  const lines = Math.max(6, (height - 260) / (fontSize * 1.85));
  return Math.max(220, Math.round(perLine * lines * 0.8));
}

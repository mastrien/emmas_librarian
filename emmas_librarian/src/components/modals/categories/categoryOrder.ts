/**
 * The list with the item at `from` moved into the gap before position `gap` (0 is the top, `length` the end); null
 * when nothing would change.
 *
 * @example movedToGap(['a', 'b', 'c'], 0, 3) // ['b', 'c', 'a']
 */
export function movedToGap<T>(items: T[], from: number, gap: number | null): T[] | null {
  if (gap === null || from < 0 || from >= items.length || gap === from || gap === from + 1) return null;
  const rest = items.filter((_, i) => i !== from);
  rest.splice(gap > from ? gap - 1 : gap, 0, items[from]);
  return rest;
}

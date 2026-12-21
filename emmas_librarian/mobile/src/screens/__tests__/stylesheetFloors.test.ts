import { describe, it, expect } from 'vitest';
import fs from 'fs';
import path from 'path';

const css = fs.readFileSync(path.join(__dirname, '../../styles.css'), 'utf8');
const rule = (selector: string): string => {
  const start = css.indexOf(`\n${selector} {`);
  expect(start, `no rule for ${selector}`).toBeGreaterThan(-1);
  return css.slice(start, css.indexOf('}', start));
};

const ROOT_PX = 16;
/** Text smaller than this is hard to read at arm's length (Arca decision 14); the bottom tabs are the one exception. */
const FLOOR_PX = 13;
const TAB_PX = 12;
/** A size relative to the text around it cannot be checked here; each one is named, with the reason it is fine. */
const RELATIVE_SIZES: { [selector: string]: string } = {
  '.m-markdown code': 'code inside a paragraph, 0.9em of text that is already 13 px or more',
};

interface Declared {
  selector: string;
  px: number | null;
  value: string;
}

function declaredFontSizes(): Declared[] {
  return [...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)].flatMap(([, selector, body]) => {
    const value = /font-size:\s*([^;]+);/.exec(body)?.[1].trim();
    if (!value) return [];
    const pxFor = (unit: string, factor: number) => (value.endsWith(unit) ? parseFloat(value) * factor : null);
    return [{ selector: selector.trim(), value, px: pxFor('rem', ROOT_PX) ?? pxFor('px', 1) }];
  });
}

describe('stylesheet floors of the accessibility decisions (Arca 10, 11, 14, 16)', () => {
  it('has no text under 13 px, and only the bottom tabs are 12 px', () => {
    const sizes = declaredFontSizes();
    const tooSmall = sizes.filter(
      ({ px, selector }) => px !== null && px < (selector === '.m-bottomnav__item' ? TAB_PX : FLOOR_PX),
    );
    expect(tooSmall).toEqual([]);
    expect(sizes.find(({ selector }) => selector === '.m-bottomnav__item')?.px).toBe(TAB_PX);
  });

  it('knows every size that is not in rem or px, so none slips under the floor', () => {
    const unchecked = declaredFontSizes().filter(({ px }) => px === null);
    expect(unchecked.map(({ selector }) => selector).sort()).toEqual(Object.keys(RELATIVE_SIZES).sort());
  });

  it('keeps the PDF view bar and the calendar days at 44 px', () => {
    expect(rule('.m-viewbar button')).toContain('min-height: 2.75rem');
    expect(rule('.m-calendar button')).toContain('min-height: 2.75rem');
  });

  it('tells the three states of an article apart, not only by the word', () => {
    expect(rule('.m-badge--new')).toContain('font-weight: 700');
    expect(rule('.m-badge--new')).toContain('color: var(--text-heading)');
    expect(rule('.m-badge--read')).toContain('color: var(--text-muted)');
    expect(rule('.m-badge--archived')).toContain('font-style: italic');
  });

  it('draws a ring on whatever has the keyboard focus', () => {
    expect(rule(':focus-visible')).toContain('outline: 2px solid');
  });
});

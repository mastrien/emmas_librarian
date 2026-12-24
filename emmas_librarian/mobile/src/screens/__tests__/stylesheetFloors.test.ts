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

const relativeSize = (selector: string): string | undefined =>
  declaredFontSizes().find((size) => size.selector === selector)?.value;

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

  it('holds each named relative size at the value that justifies it', () => {
    expect(relativeSize('.m-markdown code')).toBe('0.9em');
  });

  it('writes no font shorthand that could set a size, so the sizes above are all there is', () => {
    const shorthands = [...css.matchAll(/([^{}]+)\{[^{}]*\bfont:\s*([^;]+);/g)].filter(
      ([, , value]) => value.trim() !== 'inherit',
    );
    expect(shorthands.map(([, selector]) => selector.trim())).toEqual([]);
  });

  it('keeps the PDF view bar and the calendar days at 44 px, with room for the width of a day', () => {
    expect(rule('.m-viewbar button')).toContain('min-height: 2.75rem');
    expect(rule('.m-viewbar button')).toContain('min-width: 2.75rem');
    expect(rule('.m-calendar button')).toContain('min-height: 2.75rem');
    expect(rule('.m-highlight__page')).toContain('min-width: 2.75rem');
    expect(rule('.m-highlight__page')).toContain('min-height: 2.75rem');
    expect(rule('.m-calendar')).toContain('gap: 0.35rem 0.125rem');
  });

  it('tells the three states of an article apart, not only by the word', () => {
    expect(rule('.m-badge--new')).toContain('font-weight: 700');
    expect(rule('.m-badge--new')).toContain('color: var(--text-heading)');
    expect(rule('.m-badge--new')).toContain('border-color: var(--color-primary)');
    expect(rule('.m-badge--new')).toContain('background: var(--color-primary-subtle)');
    expect(rule('.m-badge--read')).toContain('color: var(--text-muted)');
    expect(rule('.m-badge--archived')).toContain('color: var(--text-muted)');
    expect(rule('.m-badge--archived')).toContain('font-style: italic');
    expect(rule('.m-badge--archived')).toContain('background: var(--bg-sunken)');
    expect(rule('.m-badge--archived')).toContain('border-color: transparent');
  });

  it('never writes in the accent colour over its own pale tone: orange, green, pink and red are too faint there', () => {
    const faint = css
      .split('}')
      .filter((block) => block.includes('background: var(--color-primary-subtle)'))
      .filter((block) => /[\s{;]color: var\(--color-primary(-text)?\)/.test(block));

    expect(faint).toEqual([]);
  });

  it('draws a ring on whatever has the keyboard focus', () => {
    expect(rule(':focus-visible')).toContain(
      'outline: 2px solid color-mix(in srgb, var(--color-primary-text) 75%, var(--text-heading))',
    );
    expect(rule(':focus-visible')).toContain('outline-offset: 2px');
  });

  it('keeps the sheet header fixed while its body scrolls, and the spinner still when motion is reduced (Arca 12, 13)', () => {
    expect(rule('.m-sheet__header')).toContain('position: sticky');
    expect(rule('.m-sheet__header')).toContain('top: 0');
    expect(rule('.m-sheet__header')).toContain('z-index: 1');
    expect(rule('.m-sheet__body')).toContain('max-height: 85dvh');
    expect(rule('.m-sheet__body')).toContain('overflow-y: auto');
    const reduced = /@media \(prefers-reduced-motion: reduce\) \{\s*\.m-spinner \{\s*animation: none;/;
    expect(css).toMatch(reduced);
  });

  it('keeps the diary bar at the bottom of the visible area, with the answer to Salvar large and red when it fails (Arca 9)', () => {
    expect(rule('.m-diary__bar')).toContain('position: sticky');
    expect(rule('.m-diary__bar')).toContain('bottom: 0');
    expect(rule('.m-diary__bar')).toContain('background: var(--bg-main)');
    expect(rule('.m-diary__result')).toContain('font-size: 0.9375rem');
    expect(rule('.m-diary__result--failed')).toContain('color: var(--color-danger-text)');
    // Above the bottom tabs where the screen has them; the E2E measures that they do not cover each other.
    expect(rule('  .m-screen--nav .m-diary__bar')).toContain('bottom: calc(4rem + 1px + env(safe-area-inset-bottom))');
  });
});

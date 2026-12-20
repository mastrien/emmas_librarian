import { describe, it, expect } from 'vitest';
import fs from 'fs';
import path from 'path';

const css = fs.readFileSync(path.join(__dirname, '../../styles.css'), 'utf8');
const rule = (selector: string): string => {
  const start = css.indexOf(`\n${selector} {`);
  expect(start, `no rule for ${selector}`).toBeGreaterThan(-1);
  return css.slice(start, css.indexOf('}', start));
};

describe('stylesheet floors of the accessibility decisions (Arca 10, 11, 14, 16)', () => {
  it('has no text under 12 px, and only the bottom tabs are that small', () => {
    const sizes = [...css.matchAll(/font-size: ([\d.]+)rem/g)].map((found) => Number(found[1]));
    expect(sizes.filter((size) => size < 0.8125)).toEqual([0.75]);
    expect(rule('.m-bottomnav__item')).toContain('font-size: 0.75rem');
  });

  it('keeps the PDF view bar and the calendar days at 44 px', () => {
    expect(rule('.m-viewbar button')).toContain('min-height: 2.75rem');
    expect(rule('.m-calendar button')).toContain('min-height: 2.75rem');
  });

  it('tells the state of an article apart, not only by the word', () => {
    expect(rule('.m-badge--new')).toContain('font-weight: 700');
    expect(rule('.m-badge--archived')).toContain('font-style: italic');
  });

  it('draws a ring on whatever has the keyboard focus', () => {
    expect(rule(':focus-visible')).toContain('outline: 2px solid');
  });
});

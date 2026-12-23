import { describe, it, expect } from 'vitest';
import { addressOf, baseUrlFrom } from '../computerAddress';

const CURRENT = 'http://192.168.0.10:47811';

describe('addressOf', () => {
  it('shows the address the way the computer does', () => {
    expect(addressOf(CURRENT)).toBe('192.168.0.10:47811');
  });
});

describe('baseUrlFrom', () => {
  it.each([
    ['the address and the port', '192.168.0.12:50000', 'http://192.168.0.12:50000'],
    ['only the address, keeping the port', '192.168.0.12', 'http://192.168.0.12:47811'],
    ['the address as a link, with spaces around', ' http://192.168.0.12:47811/ ', 'http://192.168.0.12:47811'],
  ])('reads %s', (_label, typed, expected) => {
    expect(baseUrlFrom(typed, CURRENT)).toBe(expected);
  });

  it.each([
    '',
    '192.168.0',
    '192.168.0.300',
    '192.168.0.010',
    '192.168.0.12:0',
    '192.168.0.12:70000',
    'exemplo.com',
    '1.2.3.4/x',
  ])('refuses "%s", showing what was typed and an example', (typed) => {
    expect(() => baseUrlFrom(typed, CURRENT)).toThrow(
      `"${typed}" não é um endereço. Digite como aparece no computador, por exemplo 192.168.0.10:47811.`,
    );
  });
});

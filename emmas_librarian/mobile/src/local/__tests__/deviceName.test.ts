import { describe, it, expect } from 'vitest';
import { deviceNameFrom } from '../deviceName';

describe('deviceNameFrom', () => {
  it.each([
    [
      'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605 Version/17.0 Mobile/15E148 Safari/604.1',
      'iPhone (Safari)',
    ],
    [
      'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 Chrome/120.0 Mobile Safari/537.36',
      'Android (Chrome)',
    ],
    ['Mozilla/5.0 (iPad; CPU OS 17_0) AppleWebKit/605 CriOS/120.0 Mobile/15E148 Safari/604.1', 'iPad (Chrome)'],
    ['Mozilla/5.0 (Android 14; Mobile; rv:120.0) Gecko/120.0 Firefox/120.0', 'Android (Firefox)'],
    ['curl/8.0', 'Navegador'],
  ])('names %j as %s', (userAgent, name) => {
    expect(deviceNameFrom(userAgent)).toBe(name);
  });
});

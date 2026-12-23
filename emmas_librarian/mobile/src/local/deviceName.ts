/**
 * A name the person will recognise in the computer's list of paired phones.
 *
 * @example deviceNameFrom('Mozilla/5.0 (Linux; Android 14; Pixel 8) ... Chrome/120.0 ...') // 'Android (Chrome)'
 */
export function deviceNameFrom(userAgent: string): string {
  const device = /iPhone|iPad|Android/.exec(userAgent)?.[0] ?? 'Navegador';
  const browser = /Firefox|FxiOS|Edg|CriOS|Chrome|Safari/.exec(userAgent)?.[0] ?? '';
  const names: Record<string, string> = { FxiOS: 'Firefox', CriOS: 'Chrome', Edg: 'Edge' };
  return browser ? `${device} (${names[browser] ?? browser})` : device;
}

const ADDRESS = /^(?:http:\/\/)?(\d{1,3}(?:\.\d{1,3}){3})(?::(\d{1,5}))?\/?$/;

const invalidAddress = (typed: string): Error =>
  new Error(
    `"${typed.slice(0, 60)}" não é um endereço. Digite como aparece no computador, por exemplo 192.168.0.10:47811.`,
  );

/**
 * The address of the computer as both screens show it.
 *
 * @example addressOf('http://192.168.0.10:47811') // '192.168.0.10:47811'
 */
export const addressOf = (baseUrl: string): string => baseUrl.replace('http://', '');

/**
 * Where to reach the computer, from the address a person typed. Without a port it keeps the one of `current`: the
 * network gives the computer a new number, while its port only changes if another program took it.
 *
 * @example baseUrlFrom('192.168.0.12', 'http://192.168.0.10:47811') // 'http://192.168.0.12:47811'
 * @throws Error in words for the screen, when it is not an IPv4 address with an optional port
 */
export function baseUrlFrom(typed: string, current: string): string {
  const [, ip, port = addressOf(current).split(':')[1]] = ADDRESS.exec(typed.trim()) ?? [];
  // A leading zero makes the browser read the number as octal: 192.168.0.010 would go to 192.168.0.8.
  const valid =
    ip?.split('.').every((part) => Number(part) <= 255 && !/^0\d/.test(part)) &&
    Number(port) >= 1 &&
    Number(port) <= 65535;
  if (!valid) throw invalidAddress(typed);
  return `http://${ip}:${port}`;
}

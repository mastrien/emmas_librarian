/**
 * How long ago something happened, as the header says it.
 *
 * @example agoLabel('2026-11-21T09:00:00.000Z', new Date('2026-11-21T09:02:00.000Z')) // 'há 2 min'
 */
export function agoLabel(iso: string, now: Date = new Date()): string {
  const minutes = Math.floor((now.getTime() - new Date(iso).getTime()) / 60_000);
  if (minutes < 1) return 'agora';
  if (minutes < 60) return `há ${minutes} min`;
  if (minutes < 24 * 60) return `há ${Math.floor(minutes / 60)} h`;
  return `em ${new Date(iso).toLocaleDateString('pt-BR')}`;
}

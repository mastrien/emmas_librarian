import { describe, it, expect, beforeEach } from 'vitest';
import { IpcChannel } from '../../../src/types';
import { CommandRegistry } from '../../commands/CommandRegistry';
import { requireLocalCommand } from '../localCommand';

describe('requireLocalCommand', () => {
  let commands: CommandRegistry;
  const refusal = (name: string) => {
    try {
      requireLocalCommand(commands, name, []);
      return null;
    } catch (error) {
      return (error as { code: string }).code;
    }
  };

  beforeEach(() => {
    commands = new CommandRegistry();
    for (const channel of Object.values(IpcChannel)) commands.add(channel, () => channel, { parameters: ['...args'] });
  });

  it('answers the commands a terminal can run, settings and files included', () => {
    expect(requireLocalCommand(commands, IpcChannel.SETTINGS_GET, ['theme']).name).toBe(IpcChannel.SETTINGS_GET);
    expect(requireLocalCommand(commands, IpcChannel.EXPORT_CSV, [3, './a.csv']).name).toBe(IpcChannel.EXPORT_CSV);
  });

  it('refuses what only the app can do', () => {
    expect(refusal(IpcChannel.PDF_GET)).toBe('ERR_GUI_ONLY');
  });

  it('refuses what would replace the library the app has open', () => {
    expect(refusal(IpcChannel.BACKUP_RESTORE_AUTO)).toBe('ERR_LIBRARY_IN_USE');
  });

  it('refuses a command that does not exist', () => {
    expect(refusal('nope')).toBe('ERR_UNKNOWN_COMMAND');
  });
});

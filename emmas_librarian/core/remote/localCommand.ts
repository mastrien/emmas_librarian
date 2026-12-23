import type { CommandRegistry, RegisteredCommand } from '../commands/CommandRegistry';
import { libraryInUse, replacesLibrary } from '../commands/libraryReplacement';
import { requireTerminalCommand } from '../commands/terminalCommands';

/**
 * The command the CLI of this computer may run inside the open app, or an AppError saying why not: the same checks
 * the CLI makes when it opens the library itself, plus one, because the app has the database open and nothing may
 * replace it.
 *
 * Usage:
 *   const command = requireLocalCommand(commands, 'projects:getAll', []);
 *   return command.run();
 */
export function requireLocalCommand(commands: CommandRegistry, name: string, args: unknown[]): RegisteredCommand {
  const command = requireTerminalCommand(commands, name, args);
  if (replacesLibrary(name)) throw libraryInUse(name);
  return command;
}

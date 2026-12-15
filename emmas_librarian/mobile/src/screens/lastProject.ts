import type { Project } from '../../../src/types';

const KEY = 'emma.lastProject';
type Memory = Pick<Storage, 'getItem' | 'setItem'>;

/** @example rememberProject(3) // the Artigos and Diário tabs now open project 3 */
export function rememberProject(projectId: number, storage: Memory = window.localStorage): void {
  storage.setItem(KEY, String(projectId));
}

/**
 * The project the Artigos and Diário tabs open: the last one seen, else the first of the list, else none.
 *
 * @example currentProjectId(await reader.listProjects())
 */
export function currentProjectId(projects: Project[], storage: Memory = window.localStorage): number | null {
  const remembered = Number(storage.getItem(KEY));
  return projects.find((project) => project.id === remembered)?.id ?? projects[0]?.id ?? null;
}

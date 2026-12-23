import React, { useCallback, useEffect } from 'react';
import { NavLink, useParams } from 'react-router-dom';
import { ScreenHeader } from '../components';
import { useReader, useWorkspace } from '../session/SessionContext';
import { useLoaded } from '../useLoaded';
import { ArticlesTab } from './ArticlesTab';
import { BottomNav } from './BottomNav';
import { DiaryTab } from './DiaryTab';
import { rememberProject } from './lastProject';
import { LinksTab } from './LinksTab';
import type { ProjectRow } from './ProjectCard';

const TABS = [
  { id: 'articles', label: 'Artigos' },
  { id: 'diary', label: 'Diário' },
  { id: 'links', label: 'Acesso rápido' },
] as const;

type TabId = (typeof TABS)[number]['id'];
const tabOf = (segment: string | undefined): TabId => TABS.find((tab) => tab.id === segment)?.id ?? 'articles';

/** Artigos and Diário are tabs of the bottom bar; Acesso rápido has none there, so it sits next to the articles. */
const PartTabs: React.FC<{ projectId: number; current: TabId }> = (props) => (
  <nav className="m-tabs" aria-label="Partes do projeto">
    {TABS.filter(({ id }) => id !== 'diary').map(({ id, label }) => (
      <NavLink
        key={id}
        to={`/projects/${props.projectId}/${id}`}
        className={`m-tab${id === props.current ? ' is-active' : ''}`}
        aria-current={id === props.current ? 'page' : undefined}
      >
        {label}
      </NavLink>
    ))}
  </nav>
);

const PartBody: React.FC<{ projectId: number; tab: TabId }> = ({ projectId, tab }) => {
  if (tab === 'diary') return <DiaryTab projectId={projectId} />;
  if (tab === 'links') return <LinksTab projectId={projectId} />;
  return <ArticlesTab projectId={projectId} />;
};

/**
 * One project: its articles, its diary and its quick access links, each in a tab of the address.
 *
 * @example <Route path="/projects/:projectId/:tab?" element={<ProjectScreen />} />
 */
export const ProjectScreen: React.FC = () => {
  const params = useParams();
  const projectId = Number(params.projectId);
  const tab = tabOf(params.tab);
  const reader = useReader();
  useWorkspace(); // redraws after a write, so the count below is the current one
  const projects = useLoaded(useCallback(() => reader.listProjects(), [reader]));
  const project: ProjectRow | undefined =
    projects.state === 'ready' ? projects.value.find((candidate) => candidate.id === projectId) : undefined;
  const pending = project ? reader.standingOf(projectId).pendingChanges : 0;
  useEffect(() => rememberProject(projectId), [projectId]);
  return (
    <main className="m-screen m-screen--nav">
      <ScreenHeader
        top
        title={tab === 'diary' ? 'Diário' : 'Artigos'}
        subtitle={project?.name}
        action={pending > 0 && <span className="m-chip m-chip--waiting">{pending} aguardando o computador</span>}
      />
      {tab !== 'diary' && <PartTabs projectId={projectId} current={tab} />}
      <PartBody projectId={projectId} tab={tab} />
      <BottomNav />
    </main>
  );
};

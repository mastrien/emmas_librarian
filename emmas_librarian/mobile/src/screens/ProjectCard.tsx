import React from 'react';
import { Link } from 'react-router-dom';
import type { Project } from '../../../src/types';
import type { ProjectCounts, ProjectStanding } from '../reader/ProjectReader';

/** A project as the list may know it: the phone's own library adds its standing and its counts. */
export type ProjectRow = Project & Partial<ProjectStanding> & Partial<ProjectCounts>;

const counted = (total: number, one: string, many: string) => (
  <span>
    <b>{total}</b> {total === 1 ? one : many}
  </span>
);

const OriginChip: React.FC<{ origin?: ProjectStanding['origin'] }> = ({ origin }) => {
  if (origin === 'own') return <span className="m-chip">Próprio</span>;
  if (origin === 'synced') return <span className="m-chip m-chip--synced">Sincronizado</span>;
  return null;
};

/** @example <ProjectCard project={project} /> */
export const ProjectCard: React.FC<{ project: ProjectRow }> = ({ project }) => (
  <Link to={`/projects/${project.id}`} className="m-project">
    <span className="m-project__head">
      <span className="m-project__name">{project.name}</span>
      <OriginChip origin={project.origin} />
    </span>
    {project.origin === 'own' && <span className="m-project__about">Criado no celular · só existe aqui</span>}
    {project.articles !== undefined && (
      <span className="m-project__counts">
        {counted(project.articles, 'artigo', 'artigos')}
        {counted(project.offlinePdfs ?? 0, 'PDF offline', 'PDFs offline')}
        {counted(project.highlights ?? 0, 'marcação', 'marcações')}
      </span>
    )}
    {!!project.pendingChanges && (
      <span className="m-project__waiting">
        {project.pendingChanges === 1 ? '1 alteração' : `${project.pendingChanges} alterações`} aguardando confirmação
        no computador
      </span>
    )}
  </Link>
);

import React, { useCallback, useState } from 'react';
import { Link } from 'react-router-dom';
import { Await, Empty, ScreenHeader } from '../components';
import { useReader, useSession, useWorkspace } from '../session/SessionContext';
import { useLoaded } from '../useLoaded';
import { BottomNav } from './BottomNav';
import { ProjectCard, type ProjectRow } from './ProjectCard';
import { ProjectSearchResults } from './ProjectSearchResults';
import { SyncButton, SyncStatusLine } from './SyncStatusLine';
import { UndoneNote } from './UndoneChanges';

const NewProject: React.FC<{ onCreate: (name: string) => Promise<unknown> }> = ({ onCreate }) => {
  const [name, setName] = useState('');
  const create = () => onCreate(name.trim()).then(() => setName(''));
  return (
    <section className="m-card">
      <h2>Novo projeto só no celular</h2>
      <input
        className="m-input"
        aria-label="Nome do projeto"
        value={name}
        onChange={(event) => setName(event.target.value)}
      />
      <button className="m-button" disabled={name.trim() === ''} onClick={() => void create()}>
        Criar projeto
      </button>
    </section>
  );
};

const ProjectList: React.FC<{ projects: ProjectRow[] }> = ({ projects }) =>
  projects.length === 0 ? (
    <Empty>Nenhum projeto nesta biblioteca.</Empty>
  ) : (
    <ul className="m-cards">
      {projects.map((project) => (
        <li key={project.id}>
          <ProjectCard project={project} />
        </li>
      ))}
    </ul>
  );

const SearchField: React.FC<{ value: string; onChange: (value: string) => void }> = ({ value, onChange }) => (
  <div className="m-search">
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14zM20 20l-3.5-3.5" />
    </svg>
    <input
      type="search"
      placeholder="Buscar em projetos e artigos"
      aria-label="Buscar em projetos e artigos"
      value={value}
      onChange={(event) => onChange(event.target.value)}
    />
  </div>
);

/** The list, or what the search finds in it. Only the phone's own library is searched across projects. */
const Projects: React.FC<{ projects: ProjectRow[]; searchable: boolean }> = ({ projects, searchable }) => {
  const [query, setQuery] = useState('');
  return (
    <>
      {searchable && <SearchField value={query} onChange={setQuery} />}
      {query.trim() ? <ProjectSearchResults projects={projects} query={query} /> : <ProjectList projects={projects} />}
    </>
  );
};

/** Where the library comes from; a paired phone says it in the header instead. */
const SourceNote: React.FC = () => {
  const reader = useReader();
  const { status } = useWorkspace();
  if (reader.source === 'local' && !status?.pairedTo)
    return (
      <p className="m-source">
        <Link to="/sync">Pareie com o computador</Link> para sincronizar.
      </p>
    );
  if (reader.source === 'desktop') return <p className="m-source">Biblioteca do computador, ao vivo.</p>;
  if (reader.source === 'file') return <p className="m-source">Arquivo aberto neste aparelho, somente leitura.</p>;
  return null;
};

/** The title bar: how the sync stands on the phone's own library, the way out on the other two. */
const ProjectsHeader: React.FC = () => {
  const reader = useReader();
  const { leave } = useSession();
  const { status } = useWorkspace();
  if (reader.source === 'local')
    return (
      <ScreenHeader
        top
        title="Projetos"
        subtitle={status && <SyncStatusLine status={status} />}
        action={<SyncButton />}
      />
    );
  return (
    <ScreenHeader
      title="Projetos"
      action={
        <button className="m-link" onClick={leave}>
          {reader.source === 'desktop' ? 'Desconectar' : 'Fechar arquivo'}
        </button>
      }
    />
  );
};

/**
 * The projects of the library on screen, and the way out of it.
 *
 * @example <Route path="/projects" element={<ProjectsScreen />} />
 */
export const ProjectsScreen: React.FC = () => {
  const reader = useReader();
  const local = reader.source === 'local';
  const projects = useLoaded(useCallback(() => reader.listProjects(), [reader]));
  const reload = projects.state === 'ready' ? projects.reload : () => undefined;
  return (
    <main className={`m-screen${local ? ' m-screen--nav' : ''}`}>
      <ProjectsHeader />
      <SourceNote />
      <UndoneNote />
      <Await loaded={projects}>{(list: ProjectRow[]) => <Projects projects={list} searchable={local} />}</Await>
      {reader.writer?.createProject && (
        <NewProject onCreate={(name) => reader.writer!.createProject!(name).then(reload)} />
      )}
      {local && <BottomNav />}
    </main>
  );
};

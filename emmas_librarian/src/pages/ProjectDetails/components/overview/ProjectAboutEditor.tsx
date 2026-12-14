import React, { useMemo } from 'react';
import { Check } from 'lucide-react';
import { MDXEditor } from '@mdxeditor/editor';
import '@mdxeditor/editor/style.css';
import { notesEditorPlugins } from '../../../../components/common/markdown/notesEditorSetup';
import { notesEditorTranslation } from '../../../../components/common/markdown/notesEditorTranslation';
import { useEditsAfterTouch } from '../../../../components/common/markdown/useEditsAfterTouch';
import { useProjectAbout, type AboutSaveState } from './useProjectAbout';

const SAVE_LABELS: Record<AboutSaveState, string> = {
  idle: '',
  saving: 'Salvando…',
  saved: 'Salvo',
  error: 'Erro ao salvar',
};

const SaveStatus: React.FC<{ state: AboutSaveState }> = ({ state }) => (
  <span className={`overview-save overview-save--${state}`} role="status">
    {state === 'saved' && <Check size={14} aria-hidden="true" />}
    {SAVE_LABELS[state]}
  </span>
);

/**
 * "Sobre o projeto" (board 154): a markdown page for the goal, the research question and the next steps, with the
 * diary's formatting bar, saved as the user types. It is the first thing the project shows.
 *
 * @example <ProjectAboutEditor projectId={3} />
 */
export const ProjectAboutEditor: React.FC<{ projectId: number }> = ({ projectId }) => (
  // One instance per project: its text, its pending save and its editor are never carried over to another project.
  <AboutPage key={projectId} projectId={projectId} />
);

const AboutPage: React.FC<{ projectId: number }> = ({ projectId }) => {
  const about = useProjectAbout(projectId);
  const plugins = useMemo(() => notesEditorPlugins(), []);
  const edits = useEditsAfterTouch(about.onChange);
  return (
    <section className="overview-about" aria-labelledby="overview-about-title">
      <div className="overview-about__head">
        <h2 id="overview-about-title" className="overview-section-title">
          Sobre o projeto
        </h2>
        <SaveStatus state={about.saveState} />
      </div>
      {about.markdown === null ? (
        <div className="overview-about__loading" aria-busy="true" />
      ) : (
        <div className="notes-editor overview-about__editor" {...edits.touch}>
          <MDXEditor
            key={projectId}
            markdown={about.markdown}
            onChange={edits.onChange}
            placeholder="Objetivo, pergunta de pesquisa, próximos passos…"
            contentEditableClassName="overview-about__content"
            plugins={plugins}
            translation={notesEditorTranslation}
          />
        </div>
      )}
    </section>
  );
};

import React from 'react';
import { Link } from 'react-router-dom';
import type { Loaded } from './useLoaded';

interface HeaderProps {
  title: string;
  back?: string;
  action?: React.ReactNode;
  /** A screen of the bottom bar: large title, no back arrow. */
  top?: boolean;
  /** Title in the middle, as the boards draw the screens reached from another. */
  centered?: boolean;
  /** The line under the title of a top screen. */
  subtitle?: React.ReactNode;
}

const BackArrow: React.FC<{ to?: string }> = ({ to }) =>
  to ? (
    <Link to={to} className="m-header__back" aria-label="Voltar">
      ‹
    </Link>
  ) : (
    <span className="m-header__back" aria-hidden="true" />
  );

/**
 * The bar at the top of a screen: where "back" goes, the title, and an optional action at the right.
 *
 * @example <ScreenHeader title="Tese" back="/projects" />
 */
export const ScreenHeader: React.FC<HeaderProps> = ({ title, back, action, top, centered, subtitle }) => (
  <header className={`m-header${top ? ' m-header--top' : ''}${centered ? ' m-header--centered' : ''}`}>
    {!top && <BackArrow to={back} />}
    <div className="m-header__heading">
      <h1 className="m-header__title">{title}</h1>
      {subtitle && <p className="m-header__subtitle">{subtitle}</p>}
    </div>
    <span className="m-header__action">{action}</span>
  </header>
);

/**
 * Draws what was loaded, or says that it is loading or why it failed (with a way to try again).
 *
 * @example <Await loaded={articles}>{(list) => <ArticleList articles={list} />}</Await>
 */
export function Await<T>(props: { loaded: Loaded<T>; children: (value: T) => React.ReactNode }): React.ReactElement {
  const { loaded } = props;
  if (loaded.state === 'loading') return <Loading />;
  if (loaded.state === 'ready') return <>{props.children(loaded.value)}</>;
  return <LoadFailure message={loaded.message} onRetry={loaded.reload} />;
}

const Loading: React.FC = () => (
  <p className="m-note m-loading" role="status">
    <span className="m-spinner" aria-hidden="true" />
    Carregando…
  </p>
);

/** What to do first, the technical reason folded away for whoever needs it, and the way to try again. */
const LoadFailure: React.FC<{ message: string; onRetry: () => void }> = ({ message, onRetry }) => (
  <div className="m-note m-note--error" role="alert">
    <p>Não consegui abrir. Verifique a conexão com o computador e tente de novo.</p>
    <details className="m-note__details">
      <summary>Detalhes</summary>
      {message}
    </details>
    <button className="m-button" onClick={onRetry}>
      Tentar de novo
    </button>
  </div>
);

/** @example <Empty>Nenhum artigo neste projeto.</Empty> */
export const Empty: React.FC<{ children: React.ReactNode }> = ({ children }) => <p className="m-note">{children}</p>;

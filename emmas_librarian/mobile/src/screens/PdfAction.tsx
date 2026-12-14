import React, { useRef } from 'react';
import { Link } from 'react-router-dom';
import type { Article } from '../../../src/types';
import type { ArticlePdf } from './useArticlePdf';

/** A button that opens the phone's file picker for a PDF. */
export const PickPdfButton: React.FC<{ attach: (file: File) => void; label: string; className: string }> = (props) => {
  const picker = useRef<HTMLInputElement>(null);
  const pick = (event: React.ChangeEvent<HTMLInputElement>) => {
    const [file] = Array.from(event.target.files ?? []);
    if (file) props.attach(file);
    event.target.value = '';
  };
  return (
    <>
      <button className={props.className} onClick={() => picker.current?.click()}>
        {props.label}
      </button>
      <input ref={picker} type="file" hidden aria-label="PDF do aparelho" onChange={pick} />
    </>
  );
};

const PRIMARY = 'm-button m-button--primary m-button--wide';

// Without the file: take it from the computer, or pick one when there is no computer to ask.
const MissingPdf: React.FC<{ pdf: ArticlePdf }> = ({ pdf }) => {
  if (!pdf.local) return <p className="m-row__detail">Este artigo não tem PDF.</p>;
  return (
    <>
      {pdf.download && (
        <button className={PRIMARY} onClick={pdf.download}>
          Baixar PDF para ler offline
        </button>
      )}
      {!pdf.download && pdf.attach && (
        <PickPdfButton attach={pdf.attach} label="Adicionar PDF deste aparelho" className={PRIMARY} />
      )}
      <p className="m-row__detail">
        {pdf.download ? 'Este PDF não está no celular.' : 'Este artigo não tem PDF no celular.'}
      </p>
    </>
  );
};

/**
 * The main button of an article: read its PDF, or get it first.
 *
 * @example <PdfAction article={article} pdf={useArticlePdf(article)} />
 */
export const PdfAction: React.FC<{ article: Article; pdf: ArticlePdf }> = ({ article, pdf }) => {
  if (pdf.local && !pdf.known) return null;
  return (
    <>
      {pdf.ready ? (
        <Link className={PRIMARY} to={`/articles/${article.id}/pdf`}>
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="M6 3h9l4 4v14H6zM14 3v5h5" />
          </svg>
          Ler PDF
        </Link>
      ) : (
        <MissingPdf pdf={pdf} />
      )}
      {pdf.problem && (
        <p className="m-note m-note--error" role="alert">
          {pdf.problem}
        </p>
      )}
    </>
  );
};

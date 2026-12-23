import { useCallback, useState } from 'react';
import type { Article } from '../../../src/types';
import { errorText } from '../errorText';
import { useReader, useWorkspace } from '../session/SessionContext';
import { useLoaded } from '../useLoaded';

export interface ArticlePdf {
  /** The PDF can be read now: it was downloaded or picked. */
  ready: boolean;
  /** Bytes kept on the phone; null when there is none. */
  size: number | null;
  /** False while the phone is still looking for the file. */
  known: boolean;
  problem: string | null;
  /** Null when there is no paired computer to take it from. */
  download: (() => void) | null;
  /** Null only with no workspace (tests of other parts of the screen). */
  attach: ((file: File) => void) | null;
}

/**
 * The state of an article's PDF and what can be done about it.
 *
 * @example const pdf = useArticlePdf(article); pdf.ready && <Link to="pdf">Ler PDF</Link>
 */
export function useArticlePdf(article: Article): ArticlePdf {
  const reader = useReader();
  const { workspace, status } = useWorkspace();
  const [problem, setProblem] = useState<string | null>(null);
  const size = useLoaded(useCallback(() => reader.pdfSize(article.id), [reader, article.id]));
  const bytes = size.state === 'ready' ? (size.value ?? null) : null;
  const run = (action: () => Promise<unknown>) =>
    void action().then(
      () => {
        setProblem(null);
        if (size.state === 'ready') size.reload();
      },
      (error: unknown) => setProblem(errorText(error)),
    );
  const download =
    workspace && status?.pairedTo
      ? () =>
          run(async () => {
            if (!(await workspace.downloadPdf(article.id)))
              throw new Error('O computador não tem PDF para este artigo.');
          })
      : null;
  const attach = workspace
    ? (file: File) => run(async () => workspace.attachPdf(article.id, new Uint8Array(await file.arrayBuffer())))
    : null;
  return {
    ready: bytes !== null,
    size: bytes,
    known: size.state === 'ready',
    problem,
    download,
    attach,
  };
}

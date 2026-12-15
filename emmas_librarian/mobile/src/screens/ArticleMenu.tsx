import React, { useState } from 'react';
import { PickPdfButton } from './PdfAction';
import type { ArticlePdf } from './useArticlePdf';

/**
 * The ⋮ of an article: keeping a PDF from the device, when the main button is doing something else.
 *
 * @example <ArticleMenu pdf={pdf} />
 */
export const ArticleMenu: React.FC<{ pdf: ArticlePdf }> = ({ pdf }) => {
  const [open, setOpen] = useState(false);
  // With no file and no computer, picking one is already the main button.
  if (!pdf.attach || !pdf.known || (!pdf.ready && !pdf.download)) return null;
  const attach = pdf.attach;
  return (
    <>
      <button className="m-menubutton" aria-label="Mais opções" aria-expanded={open} onClick={() => setOpen(!open)}>
        ⋮
      </button>
      {open && (
        <div className="m-menu">
          <PickPdfButton
            attach={(file) => {
              setOpen(false);
              attach(file);
            }}
            label={pdf.ready ? 'Trocar pelo PDF deste aparelho' : 'Adicionar PDF deste aparelho'}
            className="m-menu__item"
          />
        </div>
      )}
    </>
  );
};

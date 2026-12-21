import React, { useState } from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { HashRouter, Link, Route, Routes, useSearchParams } from 'react-router-dom';
import { describe, it, expect } from 'vitest';
import { Sheet } from '../../Sheet';
import { afterSheetsClose } from '../../sheetBehavior';

/** The PDF screen in small: a sheet whose choice changes the address (`?page=`) the way the marks do. */
const Pdf: React.FC = () => {
  const [search, setSearch] = useSearchParams();
  const [open, setOpen] = useState(false);
  const pick = () => {
    afterSheetsClose(() => setSearch({ page: '5' }, { replace: true }));
    setOpen(false);
  };
  return (
    <>
      <p>página {search.get('page') ?? '1'}</p>
      <button onClick={() => setOpen(true)}>Marcações</button>
      {open && (
        <Sheet title="Marcações deste PDF" onClose={() => setOpen(false)}>
          <button onClick={pick}>Ir para a página 5</button>
        </Sheet>
      )}
    </>
  );
};

/** Starts on screen A and walks to the PDF, so there is somewhere to go back to. */
async function openPdf(): Promise<void> {
  window.location.hash = '#/a';
  render(
    <React.StrictMode>
      <HashRouter>
        <Link to="/pdf">Abrir PDF</Link>
        <Routes>
          <Route path="/a" element={<p>tela A</p>} />
          <Route path="/pdf" element={<Pdf />} />
        </Routes>
      </HashRouter>
    </React.StrictMode>,
  );
  fireEvent.click(screen.getByRole('link', { name: 'Abrir PDF' }));
  await screen.findByText('página 1');
}

const settled = () => waitFor(() => expect(window.history.state?.sheetGuard).toBeFalsy());

describe('Sheet inside the router', () => {
  it('adds an entry that is the router’s own, so it sees no navigation', async () => {
    await openPdf();
    const router = window.history.state as { idx: number; key: string };

    fireEvent.click(screen.getByRole('button', { name: 'Marcações' }));

    expect(window.history.state).toMatchObject({ idx: router.idx, key: router.key, sheetGuard: true });
    expect(screen.getByText('página 1')).toBeInTheDocument();
  });

  it('leaves one step for the PDF when a choice changes the address as the sheet closes', async () => {
    await openPdf();
    fireEvent.click(screen.getByRole('button', { name: 'Marcações' }));

    fireEvent.click(screen.getByRole('button', { name: 'Ir para a página 5' }));
    await screen.findByText('página 5');
    await settled();
    window.history.back();

    expect(await screen.findByText('tela A')).toBeInTheDocument();
  });
});

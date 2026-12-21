import React, { useState } from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { HashRouter, Link, Route, Routes, useSearchParams } from 'react-router-dom';
import { describe, it, expect, vi } from 'vitest';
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
      <button onClick={() => setSearch({ page: '3' }, { replace: true })}>Rolar</button>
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
const pause = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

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

  it('still leaves one step when the router replaces the entry while the sheet is open (a scroll writing the page)', async () => {
    await openPdf();
    fireEvent.click(screen.getByRole('button', { name: 'Marcações' }));

    fireEvent.click(screen.getByRole('button', { name: 'Rolar' }));
    await screen.findByText('página 3');
    fireEvent.click(screen.getByRole('button', { name: 'Fechar' }));
    await pause(100);
    window.history.back();

    expect(await screen.findByText('tela A')).toBeInTheDocument();
  });

  it('keeps a sheet opened again while the entry of the first one is still on its way out', async () => {
    await openPdf();
    // The WebView takes a while to answer a history.back(): hold the real one back until the sheet is reopened.
    const realBack = window.history.back.bind(window.history);
    let release = () => undefined as void;
    const held = vi.spyOn(window.history, 'back').mockImplementation(() => {
      release = realBack;
    });
    fireEvent.click(screen.getByRole('button', { name: 'Marcações' }));

    fireEvent.click(screen.getByRole('button', { name: 'Fechar' }));
    await waitFor(() => expect(held).toHaveBeenCalledTimes(1));
    fireEvent.click(screen.getByRole('button', { name: 'Marcações' }));
    held.mockRestore();
    release();
    await pause(150);

    expect(screen.getByRole('dialog', { name: 'Marcações deste PDF' })).toBeInTheDocument();
    expect(window.history.state?.sheetGuard).toBe(true);
    window.history.back();
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(screen.getByText('página 1')).toBeInTheDocument();
  });
});

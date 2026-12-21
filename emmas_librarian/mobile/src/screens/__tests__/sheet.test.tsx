import React, { useState } from 'react';
import { render, screen, fireEvent, waitFor, within } from '@testing-library/react';
import { describe, it, expect, vi } from 'vitest';
import { Sheet } from '../../Sheet';
import { sheetsOpen } from '../../sheetBehavior';

/** A button that opens the sheet, the way a screen does. */
const Harness: React.FC<{ onClosed?: () => void }> = ({ onClosed }) => {
  const [open, setOpen] = useState(false);
  const close = () => {
    setOpen(false);
    onClosed?.();
  };
  return (
    <>
      <button onClick={() => setOpen(true)}>Abrir</button>
      {open && (
        <Sheet title="Marcações deste PDF" onClose={close}>
          <button>Primeiro</button>
          <button>Último</button>
        </Sheet>
      )}
    </>
  );
};

const opened = () => {
  render(<Harness />);
  const opener = screen.getByRole('button', { name: 'Abrir' });
  opener.focus(); // a tap focuses the button; fireEvent.click alone does not
  fireEvent.click(opener);
  return screen.getByRole('dialog', { name: 'Marcações deste PDF' });
};

describe('Sheet', () => {
  it('is a modal dialog named by its title, with an X that closes it', () => {
    const dialog = opened();

    expect(dialog).toHaveAttribute('aria-modal', 'true');
    fireEvent.click(within(dialog).getByRole('button', { name: 'Fechar' }));

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('says whether a sheet is open, for screens that leave the address alone meanwhile', () => {
    const dialog = opened();
    expect(sheetsOpen()).toBe(true);

    fireEvent.click(within(dialog).getByRole('button', { name: 'Fechar' }));

    expect(sheetsOpen()).toBe(false);
  });

  it('closes on Escape', () => {
    opened();
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('closes when the dim area around it is tapped, not when the sheet itself is', () => {
    const dialog = opened();

    fireEvent.click(dialog);
    expect(screen.getByRole('dialog')).toBeInTheDocument();

    fireEvent.click(dialog.parentElement!);
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('takes the focus in, and gives it back to what opened it', () => {
    const dialog = opened();
    expect(dialog).toHaveFocus();

    fireEvent.click(within(dialog).getByRole('button', { name: 'Fechar' }));

    expect(screen.getByRole('button', { name: 'Abrir' })).toHaveFocus();
  });

  it('keeps Tab inside: from the last control it goes to the first, and Shift+Tab goes the other way', () => {
    const dialog = opened();
    const first = within(dialog).getByRole('button', { name: 'Fechar' });
    const last = within(dialog).getByRole('button', { name: 'Último' });

    last.focus();
    fireEvent.keyDown(document, { key: 'Tab' });
    expect(first).toHaveFocus();

    fireEvent.keyDown(document, { key: 'Tab', shiftKey: true });
    expect(last).toHaveFocus();
  });
});

describe('Sheet and the Android back button (the browser history)', () => {
  it('closes on back, and the screen under it stays where it was', async () => {
    const hashBefore = window.location.hash;
    opened();

    window.history.back();

    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(window.location.hash).toBe(hashBefore);
  });

  it('takes back the entry it added when it is closed another way, so one back press is not wasted', async () => {
    const dialog = opened();
    expect(window.history.state?.sheetGuard).toBe(true);

    fireEvent.click(within(dialog).getByRole('button', { name: 'Fechar' }));

    await waitFor(() => expect(window.history.state?.sheetGuard).toBeFalsy());
  });

  it('survives React opening, closing and opening it again at once (StrictMode)', async () => {
    const onClosed = vi.fn();
    render(
      <React.StrictMode>
        <Harness onClosed={onClosed} />
      </React.StrictMode>,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Abrir' }));
    await new Promise((resolve) => setTimeout(resolve, 20));

    expect(screen.getByRole('dialog')).toBeInTheDocument();
    expect(window.history.state?.sheetGuard).toBe(true);
    expect(onClosed).not.toHaveBeenCalled();
  });
});

import { render, screen, fireEvent } from '@testing-library/react';
import { describe, it, expect, vi } from 'vitest';
import { PairCard } from '../PairCard';

describe('PairCard camera button', () => {
  it('shows that the camera is being prepared while the reading goes on, then pairs with what was read', async () => {
    let finish: (text: string) => void = () => undefined;
    const onScan = () => new Promise<string>((resolve) => (finish = resolve));
    const onPair = vi.fn(async () => undefined);
    render(<PairCard onPair={onPair} onScan={onScan} />);

    fireEvent.click(screen.getByRole('button', { name: 'Ler QR code' }));
    expect(await screen.findByRole('button', { name: 'Abrindo a câmera…' })).toBeDisabled();
    finish('codigo-lido');

    expect(await screen.findByRole('button', { name: 'Ler QR code' })).toBeEnabled();
    expect(onPair).toHaveBeenCalledWith('codigo-lido');
  });

  it('shows why the camera did not work, keeps the paste field and lets the person try again', async () => {
    const onScan = async () => {
      throw new Error('Não consegui preparar o leitor. Cole o código de pareamento do computador no campo abaixo.');
    };
    render(<PairCard onPair={async () => undefined} onScan={onScan} />);

    fireEvent.click(screen.getByRole('button', { name: 'Ler QR code' }));

    expect(await screen.findByRole('alert')).toHaveTextContent('Cole o código de pareamento do computador');
    expect(screen.getByRole('button', { name: 'Ler QR code' })).toBeEnabled();
    expect(screen.getByRole('textbox', { name: 'Código de pareamento' })).toBeInTheDocument();
  });
});

import { render, screen, fireEvent } from '@testing-library/react';
import { describe, it, expect, vi } from 'vitest';
import { Await } from '../../components';

describe('Await', () => {
  it('announces the loading as a status, with a mark that is not read aloud', () => {
    render(<Await loaded={{ state: 'loading' }}>{() => <p>pronto</p>}</Await>);

    const status = screen.getByRole('status');
    expect(status).toHaveTextContent('Carregando…');
    expect(status.querySelector('[aria-hidden="true"]')).not.toBeNull();
  });

  it('says what to do when it fails, keeps the technical message folded, and tries again', () => {
    const reload = vi.fn();
    render(<Await loaded={{ state: 'failed', message: 'Token ausente', reload }}>{() => <p>pronto</p>}</Await>);

    const alert = screen.getByRole('alert');
    expect(alert).toHaveTextContent('Não consegui abrir. Verifique a conexão com o computador e tente de novo.');
    expect(alert.querySelector('details')).not.toHaveAttribute('open');
    expect(alert.querySelector('details')).toHaveTextContent('Token ausente');

    fireEvent.click(screen.getByRole('button', { name: 'Tentar de novo' }));
    expect(reload).toHaveBeenCalledTimes(1);
  });

  it('shows what was loaded', () => {
    render(<Await loaded={{ state: 'ready', value: 7, reload: () => undefined }}>{(n) => <p>valor {n}</p>}</Await>);
    expect(screen.getByText('valor 7')).toBeInTheDocument();
  });
});

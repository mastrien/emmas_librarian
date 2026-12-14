import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { CategoryChartsGrid } from '../CategoryChartsGrid';

const rows = Array.from({ length: 9 }, (_, i) => ({ name: `Método ${i + 1}`, count: 9 - i }));

describe('CategoryChartsGrid', () => {
  it('shows the six most given answers and the rest on request', () => {
    render(<CategoryChartsGrid charts={[{ key: 'category-1', title: 'Método', rows }]} />);

    expect(screen.getAllByRole('listitem')).toHaveLength(6);
    fireEvent.click(screen.getByRole('button', { name: 'Ver as 9' }));
    expect(screen.getAllByRole('listitem')).toHaveLength(9);
    fireEvent.click(screen.getByRole('button', { name: 'Ver as 6 maiores' }));
    expect(screen.getAllByRole('listitem')).toHaveLength(6);
  });
});

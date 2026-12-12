import { describe, it, expect, beforeEach } from 'vitest';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { AppearanceSettings } from '../AppearanceSettings';
import type { AppearanceDeps } from '../../../../theme/useAppearance';
import { MemoryAppearanceStorage, RecordingTitleBar } from '../../../../theme/__tests__/fakes/appearanceFakes';

describe('AppearanceSettings (Arca 134)', () => {
  let storage: MemoryAppearanceStorage;
  let bar: RecordingTitleBar;
  let deps: AppearanceDeps;

  beforeEach(() => {
    storage = new MemoryAppearanceStorage();
    bar = new RecordingTitleBar();
    deps = { storage, root: document.createElement('html'), updateTitleBar: bar.update };
  });

  const tones = (group: string) =>
    within(screen.getByRole('group', { name: group }))
      .getAllByRole('button')
      .map((b) => b.textContent?.replace('Aa', ''));
  const pressed = (name: string) => screen.getByRole('button', { name }).getAttribute('aria-pressed');

  const chooseMode = (name: RegExp) => fireEvent.click(screen.getByRole('button', { name }));

  it('offers only the tones of the mode in use', () => {
    render(<AppearanceSettings deps={deps} />);

    expect(tones('Tom do modo claro')).toEqual(['Branco', 'Branco quente']);
    expect(screen.queryByRole('group', { name: 'Tom do modo escuro' })).not.toBeInTheDocument();
    expect([pressed('Modo Claro'), pressed('Branco')]).toEqual(['true', 'true']);

    chooseMode(/Modo Escuro/);

    expect(tones('Tom do modo escuro')).toEqual(['Grafite neutro', 'Grafite quente']);
    expect(screen.queryByRole('group', { name: 'Tom do modo claro' })).not.toBeInTheDocument();
    expect(pressed('Grafite neutro')).toBe('true');
  });

  it('keeps the tone of each mode when the mode changes', () => {
    render(<AppearanceSettings deps={deps} />);

    chooseMode(/Modo Escuro/);
    fireEvent.click(screen.getByRole('button', { name: 'Grafite quente' }));
    chooseMode(/Modo Claro/);
    expect(deps.root.dataset.tone).toBe('white');
    chooseMode(/Modo Escuro/);

    expect([deps.root.dataset.theme, deps.root.dataset.tone]).toEqual(['dark', 'warm']);
    expect(storage.getItem('theme_dark_tone')).toBe('warm');
    expect(storage.getItem('theme')).toBe('dark');
  });

  it('applies the warm white tone to light mode at once', () => {
    render(<AppearanceSettings deps={deps} />);

    fireEvent.click(screen.getByRole('button', { name: 'Branco quente' }));

    expect(deps.root.dataset.tone).toBe('warm');
    expect(pressed('Branco quente')).toBe('true');
    expect(bar.calls).toHaveLength(1);
  });

  it('keeps the accent choice', () => {
    render(<AppearanceSettings deps={deps} />);

    fireEvent.click(screen.getByRole('button', { name: 'Verde' }));

    expect(deps.root.dataset.accent).toBe('green');
    expect(storage.getItem('accent')).toBe('green');
    expect(pressed('Verde')).toBe('true');
  });
});

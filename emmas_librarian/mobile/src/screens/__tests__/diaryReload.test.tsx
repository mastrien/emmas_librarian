import { render, screen, fireEvent, act } from '@testing-library/react';
import { describe, it, expect } from 'vitest';
import type { LocalWorkspace } from '../../local/LocalWorkspace';
import { SessionProvider } from '../../session/SessionContext';
import { DiaryTab } from '../DiaryTab';
import { FakeProjectReader } from './fakes/FakeProjectReader';
import { FakeWorkspaceSignal } from './fakes/FakeWorkspaceSignal';

const TODAY = '2026-11-21';
const page = (content: string) => ({ id: 1, project_id: 1, entry_date: TODAY, content });

/** The diary open on the phone's own library, with a sync that can end behind it. */
function openDiary() {
  const reader = new FakeProjectReader();
  reader.diary = [page('velha')];
  const workspace = new FakeWorkspaceSignal();
  render(
    <SessionProvider reader={reader} leave={() => undefined} workspace={workspace as unknown as LocalWorkspace}>
      <DiaryTab projectId={1} today={TODAY} />
    </SessionProvider>,
  );
  const syncBrings = async (content: string) => {
    reader.diary = [page(content)];
    await act(async () => workspace.announce());
  };
  return { syncBrings, box: () => screen.findByRole('textbox', { name: 'Página de hoje' }) };
}

describe('the diary open while a sync ends (issue #244)', () => {
  it('shows the page the sync brought, so saving does not put the old one back', async () => {
    const { syncBrings, box } = openDiary();
    await box();

    await syncBrings('nova do computador');

    expect(await box()).toHaveValue('nova do computador');
    expect(screen.getByRole('button', { name: 'Salvar' })).toBeDisabled();
  });

  it('keeps what was typed and says the page changed', async () => {
    const { syncBrings, box } = openDiary();
    fireEvent.change(await box(), { target: { value: 'velha e minha' } });

    await syncBrings('nova do computador');

    expect(await box()).toHaveValue('velha e minha');
    expect(screen.getByRole('status')).toHaveTextContent('a página mudou desde que você escreveu');
  });
});

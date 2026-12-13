import React from 'react';
import { act, renderHook } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { ServicesProvider } from '../../../contexts/ServicesContext';
import { FakeProjectService } from '../../../services/__tests__/fakes/FakeProjectService';
import type { AskIndexPlan } from '../../../types';
import { useRecalculationBeforeRun } from '../useRecalculationBeforeRun';

const PLAN = {
  pending: 1,
  outdated: 1,
  sizeChanged: false,
  othersLosingVectors: 0,
  previousModel: null,
} as AskIndexPlan;

async function confirmWith(service: FakeProjectService) {
  service.getAskIndexPlan.mockResolvedValue(PLAN);
  const run = vi.fn();
  const wrapper = ({ children }: { children: React.ReactNode }) => (
    <ServicesProvider apiService={service}>{children}</ServicesProvider>
  );
  const { result } = renderHook(() => useRecalculationBeforeRun(), { wrapper });
  await act(() => result.current.check([1], run));
  await act(() => result.current.confirm());
  return run;
}

describe('recalculating before an investigation', () => {
  it('starts the investigation even when the recalculation fails, so each article says why', async () => {
    const service = new FakeProjectService();
    service.indexAskMissing.mockRejectedValue(new Error('sem chave'));

    expect(await confirmWith(service)).toHaveBeenCalledOnce();
  });

  it('does not start it when the recalculation is cancelled (Arca 205)', async () => {
    const service = new FakeProjectService();
    service.indexAskMissing.mockRejectedValue(new Error('AI_CANCELLED'));

    expect(await confirmWith(service)).not.toHaveBeenCalled();
  });
});

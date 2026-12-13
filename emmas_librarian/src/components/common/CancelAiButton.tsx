import React from 'react';
import { useProjectService } from '../../contexts/ServicesContext';
import type { AiScope } from '../../utils/aiCancel';
import { Button } from './Button';

/**
 * "Cancelar" beside a spinner that waits for the AI (Arca 205): a provider that never answers no longer holds the
 * screen. The waiting call then fails with `AI_CANCELLED`, which the screen does not report.
 *
 * `label` is for screens that already have a "Cancelar" of their own.
 *
 * @example {generating && <CancelAiButton scope="summary" />}
 */
export const CancelAiButton: React.FC<{ scope: AiScope; label?: string }> = ({ scope, label = 'Cancelar' }) => {
  const service = useProjectService();
  return (
    <Button size="sm" variant="ghost" onClick={() => void service.cancelAi(scope)}>
      {label}
    </Button>
  );
};

import React, { useState } from 'react';
import { useProjectService } from '../../contexts/ServicesContext';
import type { AiScope } from '../../utils/aiCancel';
import { Button, type ButtonFill } from './Button';

/**
 * "Cancelar" beside a spinner that waits for the AI (Arca 205): a provider that never answers no longer holds the
 * screen. The waiting call then fails with `AI_CANCELLED`, which the screen does not report.
 *
 * It answers the click at once with "Cancelando...": the operation can take a moment to stop (Arca 419).
 *
 * `label` is for screens that already have a "Cancelar" of their own.
 *
 * @example {generating && <CancelAiButton scope="summary" />}
 */
export const CancelAiButton: React.FC<{ scope: AiScope; label?: string; fill?: ButtonFill }> = (props) => {
  const { scope, label = 'Cancelar', fill } = props;
  const service = useProjectService();
  const [cancelling, setCancelling] = useState(false);
  const cancel = () => {
    setCancelling(true);
    // The screen removes this button when the operation ends; only a cancel that never left brings it back.
    void service.cancelAi(scope).catch(() => setCancelling(false));
  };
  return (
    <Button size="sm" variant="secondary" fill={fill} disabled={cancelling} onClick={cancel}>
      {cancelling ? 'Cancelando...' : label}
    </Button>
  );
};

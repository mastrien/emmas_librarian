import React from 'react';
import type { PendingChange } from '../local/describePending';

const SIGN_CLASS = { '+': 'add', '~': 'edit', '−': 'remove' } as const;

/** One change made on the phone, with its sign, and below it whatever else there is to say. */
export const ChangeLine: React.FC<{ change: PendingChange; children?: React.ReactNode }> = ({ change, children }) => (
  <li>
    <span className={`m-changes__sign m-changes__sign--${SIGN_CLASS[change.sign]}`}>{change.sign}</span>
    <div className="m-changes__body">
      {change.label}
      {children}
    </div>
  </li>
);

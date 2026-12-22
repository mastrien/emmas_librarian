import React from 'react';
import { Smartphone } from 'lucide-react';
import { PhoneSyncSettings } from './PhoneSyncSettings';
import { RemoteAccessSettings } from './RemoteAccessSettings';
import { SettingsCard } from './SettingsCard';

const PhoneComingSoon: React.FC = () => (
  <SettingsCard title="Em breve" icon={<Smartphone size={24} />}>
    <p className="settings-subsection-text">
      O aplicativo para celular está em desenvolvimento e vai entrar em breve. Com ele, você vai poder ler a biblioteca
      e escrever no diário pelo celular, em sincronia com este computador.
    </p>
  </SettingsCard>
);

/**
 * The phone section of the settings. A published build only says that it is coming: `DEV` is false in what
 * `vite build` makes, and the main process of a packaged app starts no server either (`offered`, RemoteAccessService).
 *
 * @example <PhoneSettings />
 */
export const PhoneSettings: React.FC<{ offered?: boolean }> = ({ offered = import.meta.env.DEV }) =>
  offered ? (
    <>
      <RemoteAccessSettings />
      <PhoneSyncSettings />
    </>
  ) : (
    <PhoneComingSoon />
  );

import React from 'react';
import { Smartphone } from 'lucide-react';
import { PhoneSyncSettings } from './PhoneSyncSettings';
import { RemoteAccessSettings } from './RemoteAccessSettings';
import { SettingsCard } from './SettingsCard';

const PhoneComingSoon: React.FC = () => (
  <SettingsCard title="Acesso pelo celular">
    {/* In the body: the page draws the section's name itself and leaves the card's title to screen readers. */}
    <div className="settings-empty">
      <Smartphone size={28} aria-hidden="true" />
      <h3>Em breve</h3>
      <p>
        O aplicativo para celular está em desenvolvimento e vai entrar em breve. Com ele, você vai poder ler a
        biblioteca e escrever no diário pelo celular, em sincronia com este computador.
      </p>
    </div>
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

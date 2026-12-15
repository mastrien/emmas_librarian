import React from 'react';
import { ScreenHeader } from '../components';
import { AppearanceCard } from './AppearanceCard';
import { BottomNav } from './BottomNav';
import { PreviewCard } from './PreviewCard';

/**
 * Ajustes: how the app looks. The sync with the computer has its own screen, reached from Projetos.
 *
 * @example <Route path="/settings" element={<SettingsScreen />} />
 */
export const SettingsScreen: React.FC = () => (
  <main className="m-screen m-screen--nav">
    <ScreenHeader top title="Ajustes" subtitle="Aparência · igual à do computador" />
    <AppearanceCard />
    <PreviewCard />
    <BottomNav />
  </main>
);

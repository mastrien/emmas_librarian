import React from 'react';

/** A sample in the three fonts, so a choice of appearance can be judged before leaving Ajustes. */
export const PreviewCard: React.FC = () => (
  <section className="m-card">
    <h2 className="m-card__label">Prévia</h2>
    <p className="m-preview__title">Mindfulness-based interventions…</p>
    <p className="m-preview__quote">Anxiety scores dropped by 0,42 SD after eight weeks of practice.</p>
    <p className="m-preview__meta">
      <span className="m-chip m-chip--synced">Incluído</span>
      <code className="m-code">10.1016/j.jad.2022.04.118</code>
    </p>
  </section>
);

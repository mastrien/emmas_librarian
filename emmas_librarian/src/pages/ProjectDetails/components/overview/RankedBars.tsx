import React from 'react';
import { UNKNOWN_PUBLISHER, type RankedCount } from './overviewNumbers';
import './overview.css';

interface RankedBarsProps {
  title: string;
  rows: RankedCount[];
  /** Said at the end of the title's line. */
  aside?: React.ReactNode;
  footer?: React.ReactNode;
}

/**
 * A card with one horizontal bar per name, the longest for the highest count.
 *
 * @example <RankedBars title="Editoras" rows={[{ name: 'Wiley', count: 3 }]} />
 */
export const RankedBars: React.FC<RankedBarsProps> = (props) => {
  const highest = Math.max(1, ...props.rows.map((r) => r.count));
  return (
    <section className="overview-card" aria-label={props.title}>
      <div className="overview-card__head">
        <h2 className="overview-card__title">{props.title}</h2>
        {props.aside && <span className="overview-muted">{props.aside}</span>}
      </div>
      {props.rows.length === 0 && <p className="overview-muted">Nenhum dado ainda.</p>}
      <ul className="overview-ranked">
        {props.rows.map((row) => (
          <li key={row.name} className={row.name === UNKNOWN_PUBLISHER ? 'is-unknown' : undefined}>
            <span className="overview-ranked__name" title={row.name}>
              {row.name}
            </span>
            <i style={{ width: `${(row.count / highest) * 100}%` }} />
            <span className="overview-ranked__count">{row.count}</span>
          </li>
        ))}
      </ul>
      {props.footer}
    </section>
  );
};

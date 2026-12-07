import type { ReactNode } from 'react';
import { ArrowLeft } from 'lucide-react';
import './dailyBonus.css';

interface RewardPageProps {
  title: string;
  theme?: 'scratch';
  onBack?: () => void;
  footer?: ReactNode;
  children: ReactNode;
}

export function RewardPage({ title, onBack, footer, children, theme }: RewardPageProps) {
  return (
    <div className={(footer ? 'db-frame db-frame-with-footer' : 'db-frame')+(theme==='scratch'?' sc-frame':'')}>
      <main className="db-page" aria-labelledby="reward-page-title">
        <header className="db-header">
          {onBack && <button type="button" className="db-back" aria-label="Back" onClick={onBack}>
            <ArrowLeft aria-hidden="true" />
          </button>}
          <div className="db-heading">
            <span className="db-art db-laurel" aria-hidden="true" />
            <h1 id="reward-page-title">
              <span className="db-art db-crown" aria-hidden="true" />
              {title}
            </h1>
            <span className="db-art db-laurel db-laurel-right" aria-hidden="true" />
          </div>
        </header>


        {children}
      </main>
      {footer}
    </div>
  );
}

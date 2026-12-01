import { ArrowLeft, Check, Info, LockKeyhole } from 'lucide-react';
import './dailyBonus.css';

interface DailyBonusProps {
  rewards: readonly number[];
  claimedCount: number;
  claimedToday: boolean;
  onBack: () => void;
  onClaim: () => void;
}

export function DailyBonus({ rewards, claimedCount, claimedToday, onBack, onClaim }: DailyBonusProps) {
  return (
    <div className="db-frame">
      <main className="db-page" aria-labelledby="daily-bonus-title">
        <header className="db-header">
          <button type="button" className="db-back" aria-label="Back" onClick={onBack}>
            <ArrowLeft aria-hidden="true" />
          </button>
          <div className="db-heading">
            <span className="db-art db-laurel" aria-hidden="true" />
            <h1 id="daily-bonus-title">
              <span className="db-art db-crown" aria-hidden="true" />
              Daily Bonus
            </h1>
            <span className="db-art db-laurel db-laurel-right" aria-hidden="true" />
          </div>
        </header>

        <p className="db-notice">
          <Info aria-hidden="true" />
          <span><strong>DEMO ONLY</strong> · No real money, deposits or cash withdrawals</span>
        </p>

        <section className="db-hero" aria-label="Daily rewards">
          <span className="db-art db-hero-art" aria-hidden="true" />
          <div className="db-hero-copy">
            <strong aria-hidden="true">Daily <em>Bonus</em></strong>
            <p>Optional daily check-in for virtual rewards</p>
          </div>
        </section>

        <div className="db-grid" role="group" aria-label="Seven-day rewards">
          {rewards.map((reward, index) => {
            const claimed = index < claimedCount;
            const available = index === claimedCount && !claimedToday;
            return (
              <section className="db-card" data-state={claimed ? 'claimed' : available ? 'available' : 'locked'} key={index}>
                <h2>
                  Day {index + 1}
                  {(available || claimed) && <span className="db-check" aria-hidden="true"><Check /></span>}
                </h2>
                <span className={`db-art db-coins${index === rewards.length - 1 ? ' db-coins-final' : ''}`} aria-hidden="true" />
                <strong className="db-amount">₹{reward.toLocaleString('en-IN')}</strong>
                <button
                  type="button"
                  className="db-claim"
                  disabled={!available}
                  onClick={onClaim}
                  aria-label={available ? `Claim Day ${index + 1} reward` : undefined}
                >
                  {!available && (claimed ? <Check aria-hidden="true" /> : <LockKeyhole aria-hidden="true" />)}
                  {claimed ? 'Claimed' : available ? 'Claim' : 'Unavailable'}
                </button>
              </section>
            );
          })}
          <span className="db-art db-gift" aria-hidden="true" />
        </div>

        <p className="db-footnote">
          <Info aria-hidden="true" />
          <span>Missed days do not reset your progress. Rewards have no cash value.</span>
        </p>
        <p className="sr-only" role="status">
          {claimedToday ? `Day ${claimedCount} reward claimed.` : ''}
        </p>
      </main>
    </div>
  );
}

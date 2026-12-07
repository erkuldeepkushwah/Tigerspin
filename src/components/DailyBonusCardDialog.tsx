import { useEffect, useRef } from 'react';
import { BadgeCheck, LockKeyhole, CalendarDays } from 'lucide-react';
import { activeCard, cardTier, dayIndex, getClaim, has, tiers, type Action, type Claim, type CardTier } from '../game/promotion';
import './dailyBonusCardDialog.css';

type Props = {
  claims: Claim[];
  points: number;
  date: string;
  claim: (action: Action, value?: string) => void;
  onClose: () => void;
};
const cards = [
  { name: 'Silver', art: 'generated-silver', theme: 'silver', tag: 'STARTER', exampleBase: 1000, exampleDaily: 30 },
  { name: 'Gold', art: 'generated-gold', theme: 'gold', tag: 'PREMIUM', exampleBase: 5000, exampleDaily: 200 },
  { name: 'Diamond', art: 'generated-diamond', theme: 'diamond', tag: 'ELITE', exampleBase: 10000, exampleDaily: 500 },
] as const;

export function DailyBonusCardDialog({ claims, points, date, claim, onClose }: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  const returnFocus = useRef<HTMLElement | null>(null);
  useEffect(() => {
    const element = dialog.current;
    returnFocus.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    if (element && !element.open) element.showModal();
    return () => {
      if (element?.open) element.close();
      returnFocus.current?.focus();
    };
  }, []);
  const current = activeCard(claims);
  const tier = cardTier(claims);
  const age = current ? dayIndex(current.date, date) : -1;
  const active = !!current && age >= 0 && age < 7;
  const remaining = active ? 7 - age : 0;
  const claimedToday = has(claims, 'card:' + date);
  const format = (n: number) => n.toLocaleString('en-IN');

  return <dialog ref={dialog} className="dbc-dialog" aria-labelledby="dbc-title"
    onCancel={event => { event.preventDefault(); onClose(); }}
    onClick={event => { if (event.target === dialog.current) onClose(); }}>
    <div className="dbc-shell">
      <header className="dbc-header">
        <div><span className="dbc-kicker">TIGER SPIN REWARDS</span><h2 id="dbc-title">Daily Bonus Card</h2></div>
        <button type="button" className="dbc-close" aria-label="Close daily bonus cards" onClick={onClose}><img src="/assets/PNG/reward-icons/close.webp" alt=""/></button>
      </header>
      <div className="dbc-balance"><img src="/assets/PNG/reward-icons/gold-coin.webp" alt=""/><span>Virtual points balance</span><strong>{format(points)}</strong></div>
      <p className="dbc-intro">Choose one 7-day card. A new card can be activated after the current one expires.</p>
      <div className="dbc-cards">
        {cards.map(({name, art, theme, tag, exampleBase, exampleDaily}) => {
          const config = tiers[name as CardTier];
          const isCurrent = active && tier === name;
          const eligible = !!getClaim(claims, points, 'activate', date, name);
          const status = isCurrent ? 'Active' : active ? 'Another card is active' : points < config.threshold ? 'Locked' : 'Ready to activate';
          return <article className={'dbc-card dbc-' + theme + (isCurrent ? ' dbc-active' : '')} key={name}>
            <div className="dbc-card-heading"><div className="dbc-card-emblem"><img src={'/assets/PNG/reward-icons/'+art+'.webp'} alt=""/></div><div><span className="dbc-tag">{tag}</span><h3>{name} Card</h3></div><span className="dbc-state">{isCurrent && <BadgeCheck aria-hidden="true"/>}{status}</span></div>
            <div className="dbc-rewards" aria-label="Reference card details, illustrative only">
              <div><small>Example base points</small><strong>{format(exampleBase)}</strong></div>
              <div><small>Example bonus × 7 days</small><strong>{format(exampleDaily)}</strong></div>
              <div><small>Example total (+{Math.round(exampleDaily * 700 / exampleBase)}%)</small><strong>{format(exampleBase + exampleDaily * 7)}</strong></div>
            </div>
            <div className="dbc-rewards" aria-label="Actual virtual rewards">
              <div><small>Actual daily reward</small><strong>{format(config.daily)} <span>pts</span></strong></div>
              <div><small>Actual 7-day total</small><strong>{format(config.daily * 7)} <span>pts</span></strong></div>
              <div><small>Days remaining</small><strong>{isCurrent ? remaining : 0}</strong></div>
            </div>
            {isCurrent && <div className="dbc-calendar" aria-label={'Day ' + (age+1) + ' of 7'}>{Array.from({length:7}, (_,i) => <span key={i} className={i===age?'dbc-day-current':i<age?'dbc-day-past':''} aria-label={'Day '+(i+1)}>{i+1}</span>)}</div>}
            <div className="dbc-card-bottom"><span>{isCurrent ? 'Expires after day 7' : config.threshold ? 'Unlock at '+format(config.threshold)+' points' : 'No points needed'}</span>
              <button type="button" className="dbc-action" disabled={isCurrent ? claimedToday : !eligible} onClick={()=>claim(isCurrent ? 'card' : 'activate',name)}>
                {isCurrent ? (claimedToday ? 'Collected today' : 'Collect '+config.daily+' pts') : eligible ? 'Activate free' : <><LockKeyhole aria-hidden="true"/> Locked</>}
              </button>
            </div>
          </article>;
        })}
      </div>
      <footer className="dbc-footer"><CalendarDays aria-hidden="true"/><span>Reference amounts are illustrative; actual rewards are listed separately. Virtual points only. No purchase, cash value or withdrawal. Daily rewards are collected manually.</span></footer>
    </div>
  </dialog>;
}

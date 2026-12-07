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
  { name: 'Silver', art: 'generated-silver', theme: 'silver', tag: 'STARTER' },
  { name: 'Gold', art: 'generated-gold', theme: 'gold', tag: 'PREMIUM' },
  { name: 'Diamond', art: 'generated-diamond', theme: 'diamond', tag: 'ELITE' },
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
        {cards.map(({name, art, theme, tag}) => {
          const config = tiers[name as CardTier];
          const isCurrent = active && tier === name;
          const eligible = !!getClaim(claims, points, 'activate', date, name);
          const status = isCurrent ? 'Active' : active ? 'Another card is active' : points < config.threshold ? 'Locked' : 'Ready to activate';
          return <article className={'dbc-card dbc-' + theme + (isCurrent ? ' dbc-active' : '')} key={name}>
            <div className="dbc-card-heading"><div className="dbc-card-emblem"><img src={'/assets/PNG/reward-icons/'+art+'.webp'} alt=""/></div><div><span className="dbc-tag">{tag}</span><h3>{name} Card</h3></div><span className="dbc-state">{isCurrent && <BadgeCheck aria-hidden="true"/>}{status}</span></div>
            <div className="dbc-rewards">
              <div><small>Daily reward</small><strong>{format(config.daily)} <span>pts</span></strong></div>
              <div><small>7-day total</small><strong>{format(config.daily * 7)} <span>pts</span></strong></div>
              <div><small>Days remaining</small><strong>{isCurrent ? remaining : '—'}</strong></div>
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
      <footer className="dbc-footer"><CalendarDays aria-hidden="true"/><span>Virtual points only. No purchase, cash value or withdrawal. Daily rewards are collected manually.</span></footer>
    </div>
  </dialog>;
}

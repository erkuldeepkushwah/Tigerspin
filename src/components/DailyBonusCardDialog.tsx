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
  { name: 'Silver', art: 'generated-silver', theme: 'silver', exampleBase: 1000, exampleDaily: 30 },
  { name: 'Gold', art: 'generated-gold', theme: 'gold', exampleBase: 5000, exampleDaily: 200 },
  { name: 'Diamond', art: 'generated-diamond', theme: 'diamond', exampleBase: 10000, exampleDaily: 500 },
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
        <h2 id="dbc-title">Daily Bonus Card</h2>
        <button type="button" className="dbc-close" aria-label="Close daily bonus cards" onClick={onClose}><img src="/assets/PNG/reward-icons/close.webp" alt=""/></button>
      </header>
      <p className="dbc-intro">Choose 1 Daily Bonus Card to purchase each time.<br/>You can select other card after expiration.</p>
      <p className="dbc-intro" role="note">Illustrative offer details only. No actual purchase, cash payout or frames are provided; working rewards use virtual points.</p>
      <div className="dbc-cards">
        {cards.map(({name, art, theme, exampleBase, exampleDaily}) => {
          const config = tiers[name as CardTier];
          const isCurrent = active && tier === name;
          const eligible = !!getClaim(claims, points, 'activate', date, name);
          const status = isCurrent ? 'Active' : 'Not active';
          return <article className={'dbc-card dbc-' + theme + (isCurrent ? ' dbc-active' : '')} key={name}>
            <div className="dbc-card-heading">
              <div className="dbc-card-emblem"><img src={'/assets/PNG/reward-icons/'+art+'.webp'} alt=""/></div>
              <div><h3>{name.toUpperCase()} CARD</h3><span className="dbc-tag">{Math.round(exampleDaily * 700 / exampleBase)}%</span></div>
              <span className="dbc-state">{isCurrent && <BadgeCheck aria-hidden="true"/>}<span>{status}<br/>(Time Remaining: {isCurrent ? remaining + ' days' : 0})</span></span>
            </div>
            <ul aria-label="Illustrative card benefits" style={{margin:0,paddingInlineStart:20,lineHeight:1.55,fontSize:13,color:'#fff'}}>
              <li>Get ₹{exampleBase} right now.</li>
              <li>{exampleDaily} Bonus × 7 days.</li>
              <li>Frames × 7 days.</li>
            </ul>
            <div className="dbc-rewards" style={{gridTemplateColumns:'1fr 1fr'}}>
              <div><small>Coins:</small><strong>{exampleBase + exampleDaily * 7}</strong></div>
              <div><small>Price:</small><strong>₹{exampleBase}</strong></div>
            </div>
            {isCurrent && <div className="dbc-calendar" aria-label={'Day ' + (age+1) + ' of 7'}>{Array.from({length:7}, (_,i) => <span key={i} className={i===age?'dbc-day-current':i<age?'dbc-day-past':''} aria-label={'Day '+(i+1)}>{i+1}</span>)}</div>}
            <div className="dbc-card-bottom"><span>{isCurrent ? 'Virtual reward: '+config.daily+' pts/day' : 'Free · '+config.daily+' pts/day'+(config.threshold ? ' · Unlock at '+format(config.threshold)+' pts' : '')}</span>
              <button type="button" className="dbc-action" disabled={isCurrent ? claimedToday : !eligible} onClick={()=>claim(isCurrent ? 'card' : 'activate',name)}>
                {isCurrent ? (claimedToday ? 'Collected today' : 'Collect '+config.daily+' pts') : eligible ? 'Activate free' : <><LockKeyhole aria-hidden="true"/> Locked</>}
              </button>
            </div>
          </article>;
        })}
      </div>
      <footer className="dbc-footer"><CalendarDays aria-hidden="true"/><span>Virtual points only. No purchase, cash value or withdrawal.</span></footer>
    </div>
  </dialog>;
}

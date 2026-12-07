import { useEffect, useRef, useState } from 'react';
import { CalendarDays, Medal, QrCode, Sparkles, Ticket, ChevronRight } from 'lucide-react';
import { activeCard, cardTier, countFreeSpins, dayIndex, getClaim, has, cashSectors, tiers, vipLevel, type Action, type Claim } from '../game/promotion';
import { ScratchCard } from './ScratchCard';
import type { ScratchTicket } from '../game/engine';
import { RewardPage } from './RewardPage';
import './promotionExtras.css';

export const extras = [
  { id:'gift', title:'Gift Code', subtitle:'Redeem a welcome code', icon:QrCode },
  { id:'spin', title:'Lucky Spin', subtitle:'Daily free + ₹5 spins', icon:Sparkles },
  { id:'vip', title:'VIP', subtitle:'Levels and daily rewards', icon:Medal },
  { id:'scratch', title:'Scratch Card', subtitle:'₹5 per card', icon:Ticket },
  { id:'card', title:'Daily Bonus Card', subtitle:'Silver, Gold and Diamond', icon:CalendarDays },
] as const;
export type ExtraId = typeof extras[number]['id'];
const extraArt: Record<ExtraId,string> = { gift:'gift-box', spin:'promo-spin', vip:'vip-crown', scratch:'promo-scratch', card:'silver-card' };
type Props = { wallet: number; scratchTicket?: ScratchTicket; onScratch: (action:'buy'|'reveal'|'next',id?:string,quantity?:number)=>void; id: ExtraId; onBack: () => void; claims: Claim[]; points: number; date: string; claim: (action:Action,value?:string,roll?:number)=>void };
export function ExtraTiles({ onOpen }: { onOpen:(id:ExtraId)=>void }) {
  return <section className="px-section" aria-label="More promotions"><h2>Reward Center</h2><div className="px-grid">
    {extras.map(({id,title,subtitle})=><button className="px-tile" key={id} onClick={()=>onOpen(id)} type="button"><span className="px-icon"><img src={'/assets/PNG/reward-icons/'+extraArt[id]+'.webp'} alt=""/></span><strong>{title}</strong><small>{subtitle}</small><ChevronRight className="px-chevron" aria-hidden="true"/></button>)}
  </div></section>;
}
function Meter({value,max}:{value:number;max:number}) {
  return <div className="px-meter"><progress value={Math.min(max,value)} max={max}/><span>{Math.min(max,value)} / {max}</span></div>;
}
export function PromotionExtra({id,onBack,claims,points,date,claim,wallet,scratchTicket,onScratch}:Props) {
  const item=extras.find(x=>x.id===id)!;
  const [code,setCode]=useState('');
  const [wheelAngle,setWheelAngle]=useState(0);
  const frame=useRef(0);
  const [seconds,setSeconds]=useState(10);
  useEffect(()=>()=>cancelAnimationFrame(frame.current),[]);
  const [wheelSpinning,setWheelSpinning]=useState(false);
  const [tab,setTab]=useState<'spin'|'challenge'|'convert'|'record'>('spin');
  const [message,setMessage]=useState('');
  const perform=(action:Action,value='',roll=0)=>{
    const result=getClaim(claims,points,action,date,value,roll);
    if (!result) {setMessage('Not available yet, or already collected.');return;}
    claim(action,value,roll);
    setMessage(action==='spin'&&value==='paid'?'₹5 virtual points used · +₹'+result.amount+' reward':result.amount ? '+₹'+result.amount+' collected!' : result.label);
  };
  const button=(action:Action,label:string,value='')=><button type="button" className="px-action" disabled={!getClaim(claims,points,action,date,value)} onClick={()=>perform(action,value)}>{label}</button>;
  const startSpin=(paid=false)=>{
    const value=paid?'paid':'';
    if(wheelSpinning||!getClaim(claims,points,'spin',date,value))return;
    const roll=Math.random();
    const targetSector=cashSectors[Math.floor(roll*cashSectors.length)].sector;
    const targetAngle=(360-targetSector*45)%360;
    const reducedMotion=window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const cruiseSeconds=10;
    const brakeSeconds=3;
    const duration=(cruiseSeconds+brakeSeconds)*1000;
    const mobile=window.matchMedia('(max-width: 767px), (pointer: coarse) and (max-height: 767px)').matches;
    const multiplier=mobile?20:5;
    const preferredSpeed=reducedMotion?36:multiplier*(960+Math.random()*240);
    const offset=(targetAngle-wheelAngle%360+360)%360;
    const effectiveSeconds=cruiseSeconds+brakeSeconds/2;
    const turns=Math.round((preferredSpeed*effectiveSeconds-offset)/360);
    const speed=(turns*360+offset)/effectiveSeconds;
    setSeconds(10);
    setMessage('');
    const startedAt=performance.now();
    setWheelSpinning(true);
    const animate=(now:number)=>{
      const elapsed=Math.min(duration,now-startedAt);
      const t=elapsed/1000;
      setSeconds(Math.max(0,Math.ceil(cruiseSeconds-t)));
      const braking=Math.max(0,t-cruiseSeconds);
      const angle=speed*(t-braking*braking/(2*brakeSeconds));
      setWheelAngle(wheelAngle+angle);
      if(elapsed<duration) frame.current=window.requestAnimationFrame(animate);
      else {
        setWheelAngle(targetAngle);
        perform('spin',value,roll);
        setWheelSpinning(false);
      }
    };
    frame.current=window.requestAnimationFrame(animate);
  };
  const usePaidSpin=!getClaim(claims,points,'spin',date);
  const history=(prefix?:string)=> {
    const rows=claims.filter(c=>c.amount>0&&(!prefix||c.key.startsWith(prefix)));
    return <div className="px-list">{rows.length?rows.map(c=><div className="px-row" key={c.key}><span>{c.label.replace(/\bpoints\b/gi,'bonus')}<small>{c.date}</small></span><b>+₹{c.amount}</b></div>):<p>No rewards collected yet.</p>}</div>;
  };
  const card=activeCard(claims), tier=cardTier(claims);
  const cardActive=!!card&&dayIndex(card.date,date)>=0&&dayIndex(card.date,date)<7;
  if(id==='scratch') return <RewardPage title={item.title} onBack={onBack} theme="scratch"><ScratchCard wallet={wallet} ticket={scratchTicket} onBuy={quantity=>onScratch('buy',undefined,quantity)} onReveal={id=>onScratch('reveal',id)} onNext={()=>onScratch('next')}/></RewardPage>;
  return <RewardPage title={item.title} onBack={onBack}>
    <div className={"px-detail px-promo-"+id}>
      <div className="px-hero"><img src={'/assets/PNG/reward-icons/'+extraArt[id]+'.webp'} alt=""/><div><small>REWARD CENTER</small><h2>{item.title}</h2><p>₹{points.toLocaleString('en-IN')}</p></div></div>
      {id==='gift'&&<section className="px-panel"><h3>Redeem gift code</h3><p>Welcome code: <b>TIGERWELCOME</b> · ₹50 · one time.</p><form onSubmit={e=>{e.preventDefault();perform('gift',code);}}><label htmlFor="px-code">Enter gift code</label><input id="px-code" value={code} onChange={e=>setCode(e.target.value)} placeholder="Gift code" autoComplete="off"/><button className="px-action" disabled={!code.trim()||has(claims,'gift')}>{has(claims,'gift')?'Redeemed':'Confirm'}</button></form></section>}
      {id==='spin'&&<section className="px-panel"><div className="px-tabs">{(['spin','challenge','convert','record'] as const).map(t=><button type="button" key={t} aria-pressed={tab===t} onClick={()=>setTab(t)}>{t}</button>)}</div>
       {tab==='spin'&&<><div className="px-spin-timer" role="timer" style={{textAlign:'center',fontWeight:700,fontVariantNumeric:'tabular-nums'}}>{wheelSpinning?(seconds?'High speed · '+seconds+'s':'Slowing down…'):'Spin time · 10s + slowdown'}</div><div className="px-wheel-wrap"><div className="px-pointer"/><div className="px-prize-wheel" role="group" aria-label={wheelSpinning?'Prize wheel spinning':'Prize wheel'}><span className="px-prize-disc" style={{transform:'rotate('+wheelAngle+'deg)'}}/><span className="px-prize-hub"/><button type="button" aria-label={usePaidSpin?'Spin for ₹5':'Free spin'} disabled={wheelSpinning||!getClaim(claims,points,'spin',date,usePaidSpin?'paid':'')} onClick={()=>startSpin(usePaidSpin)} style={{position:'absolute',inset:'35.3%',border:0,borderRadius:'50%',background:'transparent',color:'white',fontWeight:700,padding:'16% 0 0',cursor:'pointer'}}>{usePaidSpin?'₹5':''}</button></div></div><Meter value={countFreeSpins(claims)} max={7}/><p>Only the six cash sectors can win. Up to 7 free spins, with one available each day. Additional spins cost ₹5 virtual points each.</p><div className="px-spin-actions"><button className="px-action px-spin-free" type="button" disabled={wheelSpinning||!getClaim(claims,points,'spin',date)} onClick={()=>startSpin(false)}>Free spin</button><button className="px-action px-spin-paid" type="button" disabled={wheelSpinning||!getClaim(claims,points,'spin',date,'paid')} onClick={()=>startSpin(true)}>Spin · ₹5</button></div></>}
       {tab==='challenge'&&<><h3>Seven free spins</h3><Meter value={countFreeSpins(claims)} max={7}/></>}
       {tab==='convert'&&<p>Spin rewards automatically enter your game balance. Cash conversion is unavailable.</p>}
       {tab==='record'&&history('spin:')}
      </section>}
      {id==='vip'&&<section className="px-panel"><h3>VIP {vipLevel(points)}</h3><Meter value={vipLevel(points)===8?100:points%100} max={100}/><p>Earn ₹100 per level. VIP 8 is the highest level.</p>{button('vip','Collect VIP daily reward')}<div className="px-levels">{Array.from({length:8},(_,i)=><span className={vipLevel(points)>=i+1?'px-unlocked':''} key={i}>VIP {i+1}</span>)}</div></section>}
      {id==='card'&&<section className="px-panel"><h3>Choose one seven-day bonus card</h3><p>Free activation with earned rewards. No purchase or deduction.</p>{Object.entries(tiers).map(([name,t])=><div className={'px-tier px-'+name.toLowerCase()} key={name}><h3>{name} Card</h3><p>₹{t.daily} per day · ₹{t.threshold} to unlock</p>{button('activate',cardActive&&tier===name?'Active':'Activate',name)}</div>)}{cardActive&&card&&<><Meter value={dayIndex(card.date,date)+1} max={7}/>{button('card','Collect today’s bonus')}</>}</section>}
      <p className="px-message" role="status">{message}</p>
      {id!=='spin'&&history(id)}
    </div>
  </RewardPage>;
}

import { useState } from 'react';
import { CalendarDays, Coins, Crown, Gift, Medal, PackageOpen, QrCode, Sparkles, Ticket, Trophy, ChevronRight } from 'lucide-react';
import { activeCard, cardTier, count, dayIndex, getClaim, has, spinPrizes, tiers, vipLevel, type Action, type Claim } from '../game/promotion';
import { RewardPage } from './RewardPage';
import './promotionExtras.css';

export const extras = [
  { id:'gift', title:'Gift Code', subtitle:'Redeem a welcome code', icon:QrCode },
  { id:'ranking', title:'Ranking', subtitle:'Your reward activity', icon:Trophy },
  { id:'free', title:'Welcome Points', subtitle:'Collect a free welcome gift', icon:Gift },
  { id:'spin', title:'Lucky Spin', subtitle:'7 free daily spins', icon:Sparkles },
  { id:'king', title:'Tiger King', subtitle:'Reward achievements', icon:Crown },
  { id:'pot', title:'Bonus Pot', subtitle:'Collect 10 daily rewards', icon:Coins },
  { id:'pack', title:'Free Gift Pack', subtitle:'Unlock milestone gifts', icon:PackageOpen },
  { id:'vip', title:'VIP', subtitle:'Levels and daily rewards', icon:Medal },
  { id:'scratch', title:'Scratch Card', subtitle:'30 free daily cards', icon:Ticket },
  { id:'card', title:'Daily Bonus Card', subtitle:'Silver, Gold and Diamond', icon:CalendarDays },
] as const;
export type ExtraId = typeof extras[number]['id'];
const extraArt: Record<ExtraId,string> = { gift:'gift-box', ranking:'weekly-reward', free:'gift-box', spin:'promo-spin', king:'vip-crown', pot:'promo-pot', pack:'promo-pack', vip:'vip-crown', scratch:'promo-scratch', card:'silver-card' };
type Props = { id: ExtraId; onBack: () => void; claims: Claim[]; points: number; date: string; claim: (action:Action,value?:string,roll?:number)=>void };
export function ExtraTiles({ onOpen }: { onOpen:(id:ExtraId)=>void }) {
  return <section className="px-section" aria-label="More promotions"><h2>Reward Center</h2><div className="px-grid">
    {extras.map(({id,title,subtitle,icon:Icon})=><button className="px-tile" key={id} onClick={()=>onOpen(id)} type="button"><span className="px-icon"><img src={'/assets/PNG/reward-icons/'+extraArt[id]+'.webp'} alt=""/></span><strong>{title}</strong><small>{subtitle}</small><ChevronRight className="px-chevron" aria-hidden="true"/></button>)}
  </div></section>;
}
function Meter({value,max}:{value:number;max:number}) {
  return <div className="px-meter"><progress value={Math.min(max,value)} max={max}/><span>{Math.min(max,value)} / {max}</span></div>;
}
export function PromotionExtra({id,onBack,claims,points,date,claim}:Props) {
  const item=extras.find(x=>x.id===id)!;
  const [code,setCode]=useState('');
  const [spinRotation,setSpinRotation]=useState(0);
  const [tab,setTab]=useState<'spin'|'challenge'|'convert'|'record'>('spin');
  const [message,setMessage]=useState('');
  const perform=(action:Action,value='',roll=0)=>{
    const result=getClaim(claims,points,action,date,value,roll);
    if (!result) {setMessage('Not available yet, or already collected.');return;}
    claim(action,value,roll);
    setMessage(result.amount ? '+'+result.amount+' virtual points collected!' : result.label);
  };
  const button=(action:Action,label:string,value='')=><button type="button" className="px-action" disabled={!getClaim(claims,points,action,date,value)} onClick={()=>perform(action,value)}>{label}</button>;
  const history=(prefix?:string)=> {
    const rows=claims.filter(c=>c.amount>0&&(!prefix||c.key.startsWith(prefix)));
    return <div className="px-list">{rows.length?rows.map(c=><div className="px-row" key={c.key}><span>{c.label}<small>{c.date}</small></span><b>+{c.amount} pts</b></div>):<p>No rewards collected yet.</p>}</div>;
  };
  const card=activeCard(claims), tier=cardTier(claims);
  const cardActive=!!card&&dayIndex(card.date,date)>=0&&dayIndex(card.date,date)<7;
  const earned=claims.reduce((sum,c)=>sum+c.amount,0);
  const activities=new Set(claims.filter(c=>c.amount>0).map(c=>c.key.split(':')[0])).size;
  const rankings=Object.entries(claims.reduce<Record<string,number>>((a,c)=>{if(c.amount>0)a[c.label]=(a[c.label]||0)+c.amount;return a;},{})).sort((a,b)=>b[1]-a[1]).slice(0,10);
  return <RewardPage title={item.title} onBack={onBack}>
    <div className={"px-detail px-promo-"+id}>
      <div className="px-hero"><img src={'/assets/PNG/reward-icons/'+extraArt[id]+'.webp'} alt=""/><div><small>REWARD CENTER</small><h2>{item.title}</h2><p>{points.toLocaleString('en-IN')} virtual points</p></div></div>
      <p className="px-note">Virtual rewards only. No purchase, cash value or withdrawal.</p>
      {id==='gift'&&<section className="px-panel"><h3>Redeem gift code</h3><p>Welcome code: <b>TIGERWELCOME</b> · 50 points · one time.</p><form onSubmit={e=>{e.preventDefault();perform('gift',code);}}><label htmlFor="px-code">Enter gift code</label><input id="px-code" value={code} onChange={e=>setCode(e.target.value)} placeholder="Gift code" autoComplete="off"/><button className="px-action" disabled={!code.trim()||has(claims,'gift')}>{has(claims,'gift')?'Redeemed':'Confirm'}</button></form></section>}
      {id==='ranking'&&<section className="px-panel"><h3>Top 10 reward activities</h3><p>Your personal ranking by points earned. Global standings are unavailable.</p><div className="px-list">{rankings.length?rankings.map(([label,total],i)=><div className="px-row" key={label}><span><b>#{i+1}</b> {label}</span><b>{total} pts</b></div>):<p>Collect a reward to see your ranking.</p>}</div></section>}
      {id==='free'&&<section className="px-panel px-center"><Gift className="px-large"/><h3>200 welcome points</h3><p>One-time welcome reward. No referral or recharge required.</p>{button('free',has(claims,'free')?'Collected':'Collect 200 points')}</section>}
      {id==='spin'&&<section className="px-panel"><div className="px-tabs">{(['spin','challenge','convert','record'] as const).map(t=><button type="button" key={t} aria-pressed={tab===t} onClick={()=>setTab(t)}>{t}</button>)}</div>
       {tab==='spin'&&<><div className="px-wheel-wrap"><div className="px-pointer"/><div className="px-wheel" style={{transform:'rotate('+spinRotation+'deg)'}}>{spinPrizes.map((n,i)=><span key={n} style={{transform:'rotate('+(i*45+22.5)+'deg) translateY(-88px) rotate(-'+(i*45+22.5)+'deg)'}}>{n}</span>)}<span className="px-wheel-center">★</span></div></div><Meter value={count(claims,'spin:')} max={7}/><p>One free spin each day, up to seven. Equal chance for each displayed point value.</p><button className="px-action" type="button" disabled={!getClaim(claims,points,'spin',date)} onClick={()=>{const roll=Math.random();const i=Math.floor(roll*spinPrizes.length);setSpinRotation(r=>Math.ceil(r/360)*360+1080+360-(i*45+22.5));perform('spin','',roll);}}>Free spin</button></>}
       {tab==='challenge'&&<><h3>Seven free spins</h3><Meter value={count(claims,'spin:')} max={7}/></>}
       {tab==='convert'&&<p>Spin rewards automatically enter your virtual points balance. Cash conversion is unavailable.</p>}
       {tab==='record'&&history('spin:')}
      </section>}
      {id==='king'&&<section className="px-panel"><h3>Tiger King achievements</h3><p>Complete different reward activities to earn badges.</p>{[1,3,5,8].map((n,i)=><div className="px-row" key={n}><span>{['Rookie','Explorer','Champion','Tiger King'][i]}<small>{n} different activities</small></span><b>{activities>=n?'Unlocked':activities+'/'+n}</b></div>)}<Meter value={activities} max={8}/><p>Total new promotion points: {earned}</p></section>}
      {id==='pot'&&<section className="px-panel px-center"><img className="px-custom-art" src="/assets/PNG/reward-icons/promo-pot.webp" alt="Golden bonus pot"/><h3>Bonus Pot</h3><Meter value={count(claims,'pot:')} max={10}/><p>Already collected: {count(claims,'pot:')} points · Total welcome bonus: 10 points.</p><details><summary>Rules & details</summary><p>Collect 1 point per day for up to 10 days.</p>{history('pot:')}</details>{button('pot','Collect daily point')}</section>}
      {id==='pack'&&<section className="px-panel"><img className="px-custom-art" src="/assets/PNG/reward-icons/promo-pack.webp" alt="Golden gift pack"/><h3>Milestone gift packs</h3><p>Unlock free gifts using your earned points total. Points are not spent.</p>{[100,250,500,1000,2000].map(n=><div className="px-row" key={n}><span>{n} point milestone<small>Gift: {n/10} points</small></span>{button('pack',has(claims,'pack:'+n)?'Collected':'Claim',String(n))}</div>)}</section>}
      {id==='vip'&&<section className="px-panel"><h3>VIP {vipLevel(points)}</h3><Meter value={vipLevel(points)===8?100:points%100} max={100}/><p>Earn 100 points per level. VIP 8 is the highest level.</p>{button('vip','Collect VIP daily reward')}<div className="px-levels">{Array.from({length:8},(_,i)=><span className={vipLevel(points)>=i+1?'px-unlocked':''} key={i}>VIP {i+1}</span>)}</div></section>}
      {id==='scratch'&&<section className="px-panel px-center"><img className="px-custom-art" src="/assets/PNG/reward-icons/promo-scratch.webp" alt="Lucky scratch tickets"/><h3>Daily scratch card</h3><Meter value={count(claims,'scratch:')} max={30}/><p>Reveal a free card each day for up to 30 days. Equal chance of 1, 2, 5, 10, 20 or 30 virtual points.</p><button className="px-reveal" type="button" disabled={!getClaim(claims,points,'scratch',date)} onClick={()=>perform('scratch','',Math.random())}>{has(claims,'scratch:'+date)?'Revealed today':'Tap to reveal'}</button></section>}
      {id==='card'&&<section className="px-panel"><h3>Choose one seven-day bonus card</h3><p>Free activation with earned points. No purchase or deduction.</p>{Object.entries(tiers).map(([name,t])=><div className={'px-tier px-'+name.toLowerCase()} key={name}><h3>{name} Card</h3><p>{t.daily} points per day · {t.threshold} points to unlock</p>{button('activate',cardActive&&tier===name?'Active':'Activate',name)}</div>)}{cardActive&&card&&<><Meter value={dayIndex(card.date,date)+1} max={7}/>{button('card','Collect today’s bonus')}</>}</section>}
      {(['scratch','pack','pot','spin'] as string[]).includes(id)&&<section className="px-panel" aria-label="Reference promotion text">
        <h3>Promotion reference</h3><p>Illustrative text only — cash, recharge offers, paid spins and physical prizes are not available in TigerSpin. Actual rewards and progress are shown above.</p>
        {id==='scratch'&&<><h3>SCRATCH CARD</h3><p>Logging in every day can get rewards......</p><p>30 Cards · Reload to activate 30 cards · 0/100 · ADD · REWARD RULES</p><h3>Rewards</h3>{[['CASH','1–10'],['BONUS','1–10'],['CASH','20–50'],['BONUS','20–50'],['CASH','100–200'],['BONUS','100–200'],['CASH','10000']].map(([label,amount],i)=><div className="px-row" key={i}><span>{label}</span><b>{amount}</b></div>)}</>}
        {id==='pack'&&<><h3>FREE GIFT PACK</h3><p>If you successfully invite friends to recharge, you will get ₹50. Successfully invite the second friend to recharge and you will get ₹100. If you successfully invite three friends, you will receive ₹150.</p><p>₹50 · SHARE (0/1)</p><p>Share the highest reward of ₹300</p><h3>Recharge Reward Progress</h3><p>1 — 2 — 3 — 4 — ₹2399</p><p>After all 5 gift packages are recharged, the reward will be ₹2399.</p><h3>Gift Packages</h3>{[['₹199','+₹209','+215'],['₹999','+₹1059','+1099'],['₹3999','+₹4319','+4599'],['₹9999','Not fully visible','Not fully visible']].map(([price,cash,vip])=><div className="px-row" key={price}><span>{price}<small>Extra Cash: {cash} · VIP Bonus: {vip}</small></span><b>{price}</b></div>)}</>}
        {id==='pot'&&<><h3>BONUS POT</h3><p>Rules · Details</p><p>₹0.25</p><p>Progress: 0/10</p><p>Already Collected: ₹0</p><p>Total Welcome Bonus: ₹10</p><p>Collect</p></>}
        {id==='spin'&&<><h3>LUCKY SPIN</h3><p>Spin · Challenge · Convert · Record</p><p>New users can get one free spin every day for 7 consecutive days.</p><h3>Spin Wheel Rewards</h3>{['₹50 Cash','₹30 Cash','₹1 Cash','iPhone 15 Pro Max','₹200 Cash','₹1 Phone','₹2 Cash','₹10 Cash'].map(label=><div className="px-row" key={label}>{label}</div>)}<p>Spin Options: Free · ₹100 · ₹300</p><p>Tickets: 0 · Phone Coupons: 0 · Phone Rewards: 0</p></>}
      </section>}
      <p className="px-message" role="status">{message}</p>
      {id!=='ranking'&&id!=='king'&&id!=='spin'&&history(id==='free'?'free':id)}
    </div>
  </RewardPage>;
}

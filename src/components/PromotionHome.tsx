import { useEffect, useRef, useState, type ReactNode } from 'react';
import { DailyBonusCardDialog } from './DailyBonusCardDialog';
import { ExtraTiles, PromotionExtra, type ExtraId } from './PromotionExtras';
import type { ScratchTicket } from '../game/engine';
import type { Claim, Action } from '../game/promotion';
import { ChevronRight } from 'lucide-react';
import { RewardPage } from './RewardPage';
import './promotionHome.css';

const offers = [
  { page: 'invite', title: 'Invite', accent: 'Friends', description: 'Share the arcade with your friends.' },
  { page: 'novice', title: 'Watch', accent: 'Videos', description: 'Browse 7 YouTube videos.' },
  { page: 'daily', title: 'Daily', accent: 'Bonus', description: 'Daily check-in rewards.' },
] as const;

interface PromotionHomeProps {
  onOpen: (page: (typeof offers)[number]['page']) => void;
  navigation: ReactNode;
  claims: Claim[];
  points: number;
  wallet: number;
  scratchTicket?: ScratchTicket;
  onScratch: (action:'buy'|'reveal'|'next',id?:string,quantity?:number)=>void;
  date: string;
  claim: (action:Action,value?:string,roll?:number)=>void;
}

export function PromotionHome({ onOpen, navigation, claims, points, date, claim, wallet, scratchTicket, onScratch }: PromotionHomeProps) {
  const [selected,setSelected]=useState<ExtraId|null>(null);
  const [showNotice, setShowNotice] = useState(true);
  const notice = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const element = notice.current;
    if (showNotice && element && !element.open) element.showModal();
    return () => { if (element?.open) element.close(); };
  }, [showNotice]);
  if(selected && selected !== 'card') return <PromotionExtra key={selected} id={selected} wallet={wallet} scratchTicket={scratchTicket} onScratch={onScratch} onBack={()=>setSelected(null)} claims={claims} points={points} date={date} claim={claim} />;
  return (
    <RewardPage title="Promotion" footer={navigation}>
      {showNotice && <dialog ref={notice} className="ph-virtual-notice" aria-labelledby="ph-notice-title" onCancel={event=>{event.preventDefault();setShowNotice(false);}} onClick={event=>{if(event.target===notice.current)setShowNotice(false);}} style={{maxWidth:'min(360px, 90vw)',width:'90%',border:'2px solid #f4c86c',borderRadius:16,padding:0,background:'#27123f',color:'#fff',boxShadow:'0 8px 32px #0009'}}>
        <section style={{padding:20,textAlign:'center',position:'relative'}}>
          <button type="button" aria-label="Close notice" onClick={()=>setShowNotice(false)} style={{position:'absolute',top:8,right:8,color:'#fff',background:'transparent',border:0,fontSize:25,cursor:'pointer'}}>×</button>
          <h2 id="ph-notice-title" style={{color:'#ffe19b',margin:'8px 20px 12px'}}>Virtual Game</h2>
          <p style={{lineHeight:1.5}}>Tiger Spin is a virtual game for entertainment only. All ₹ amounts represent virtual game credits, not real money. No real deposits, purchases, cash payouts or withdrawals. Sample offers are illustrations only.</p>
          <button type="button" onClick={()=>setShowNotice(false)} style={{marginTop:16,border:0,borderRadius:8,padding:'10px 36px',background:'#2c9e37',color:'#fff',fontWeight:700,cursor:'pointer'}}>OK</button>
        </section>
      </dialog>}
      <div className="ph-offers">
        {offers.map(({ page, title, accent, description }) => (
          <button
            type="button"
            className={`ph-offer ph-${page}`}
            key={page}
            aria-label={`${title} ${accent}`}
            aria-describedby={`promotion-${page}-description`}
            onClick={() => onOpen(page)}
          >
            <span className="ph-art ph-icon" aria-hidden="true" />
            <span className="ph-copy">
              <strong>{title} <em>{accent}</em></strong>
              <span id={`promotion-${page}-description`}>{description}</span>
            </span>
            <span className="ph-art ph-illustration" aria-hidden="true" />
            <ChevronRight className="ph-arrow" aria-hidden="true" />
          </button>
        ))}
      </div>
      <ExtraTiles onOpen={setSelected} />
      {selected === 'card' && <DailyBonusCardDialog claims={claims} points={points} date={date} claim={claim} onClose={()=>setSelected(null)} />}
    </RewardPage>
  );
}

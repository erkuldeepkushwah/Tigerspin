import { useState, type ReactNode } from 'react';
import { DailyBonusCardDialog } from './DailyBonusCardDialog';
import { ExtraTiles, PromotionExtra, type ExtraId } from './PromotionExtras';
import type { Claim, Action } from '../game/promotion';
import { ChevronRight } from 'lucide-react';
import { RewardPage } from './RewardPage';
import './promotionHome.css';

const offers = [
  { page: 'invite', title: 'Invite', accent: 'Friends', description: 'Share the arcade with your friends.' },
  { page: 'novice', title: 'Watch', accent: 'Videos', description: 'Browse 7 YouTube videos.' },
  { page: 'daily', title: 'Daily', accent: 'Bonus', description: 'Optional daily check-in for virtual rewards.' },
] as const;

interface PromotionHomeProps {
  onOpen: (page: (typeof offers)[number]['page']) => void;
  navigation: ReactNode;
  claims: Claim[];
  points: number;
  date: string;
  claim: (action:Action,value?:string,roll?:number)=>void;
}

export function PromotionHome({ onOpen, navigation, claims, points, date, claim }: PromotionHomeProps) {
  const [selected,setSelected]=useState<ExtraId|null>(null);
  if(selected && selected !== 'card') return <PromotionExtra key={selected} id={selected} onBack={()=>setSelected(null)} claims={claims} points={points} date={date} claim={claim} />;
  return (
    <RewardPage title="Promotion" footer={navigation}>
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

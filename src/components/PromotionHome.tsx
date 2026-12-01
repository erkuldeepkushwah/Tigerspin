import type { ReactNode } from 'react';
import { ChevronRight } from 'lucide-react';
import { RewardPage } from './RewardPage';
import './promotionHome.css';

const offers = [
  { page: 'invite', title: 'Invite', accent: 'Friends', description: 'Share the demo arcade with your friends.' },
  { page: 'novice', title: 'Novice', accent: 'Reward', description: 'Complete beginner tasks and get rewards.' },
  { page: 'daily', title: 'Daily', accent: 'Bonus', description: 'Optional daily check-in for virtual rewards.' },
] as const;

interface PromotionHomeProps {
  onOpen: (page: (typeof offers)[number]['page']) => void;
  navigation: ReactNode;
}

export function PromotionHome({ onOpen, navigation }: PromotionHomeProps) {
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
    </RewardPage>
  );
}

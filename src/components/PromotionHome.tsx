import { ChevronRight, Gift, Headphones, Home, User, Wallet } from 'lucide-react';
import { RewardPage } from './RewardPage';
import './promotionHome.css';

const offers = [
  { page: 'invite', title: 'Invite', accent: 'Friends', description: 'Share the demo arcade with your friends.' },
  { page: 'novice', title: 'Novice', accent: 'Reward', description: 'Complete beginner tasks and get rewards.' },
  { page: 'daily', title: 'Daily', accent: 'Bonus', description: 'Optional daily check-in for virtual rewards.' },
] as const;

const tabs = [
  { page: 'home', label: 'Home', icon: Home },
  { page: 'promotion', label: 'Promotion', icon: Gift },
  { page: 'withdraw', label: 'Withdraw', icon: Wallet },
  { page: 'support', label: 'Support', icon: Headphones },
  { page: 'profile', label: 'My Account', icon: User },
] as const;

interface PromotionHomeProps {
  onOpen: (page: (typeof offers)[number]['page']) => void;
  onTab: (page: (typeof tabs)[number]['page']) => void;
}

export function PromotionHome({ onOpen, onTab }: PromotionHomeProps) {
  const navigation = (
    <nav className="ph-nav" aria-label="Main navigation">
      {tabs.map(({ page, label, icon: Icon }) => (
        <button type="button" key={page} aria-current={page === 'promotion' ? 'page' : undefined} onClick={() => onTab(page)}>
          <Icon aria-hidden="true" />
          <span>{label}</span>
        </button>
      ))}
    </nav>
  );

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

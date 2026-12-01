import { Gift, Headphones, Home, Wallet, User } from 'lucide-react';
import './arcadeNavigation.css';

const tabs = [
  { page: 'home', label: 'Home', icon: Home },
  { page: 'promotion', label: 'Promotion', icon: Gift },
  { page: 'withdraw', label: 'Withdrawal', icon: Wallet },
  { page: 'support', label: 'Support', icon: Headphones },
  { page: 'profile', label: 'My Account', icon: User },
] as const;

type Tab = (typeof tabs)[number]['page'];

export function ArcadeNavigation({ current, onTab }: { current: string; onTab: (page: Tab) => void }) {
  if (!tabs.some(({ page }) => page === current)) return null;

  return (
    <nav className="arcade-nav" aria-label="Main navigation">
      {tabs.map(({ page, label, icon: Icon }) => (
        <button
          className="arcade-tab"
          type="button"
          key={page}
          aria-current={page === current ? 'page' : undefined}
          onClick={() => onTab(page)}
        >
          <Icon aria-hidden="true" />
          <span>{label}</span>
        </button>
      ))}
    </nav>
  );
}

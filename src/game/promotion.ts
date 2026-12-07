export type Claim = { key: string; date: string; label: string; amount: number };
export type Action = 'gift' | 'free' | 'spin' | 'pot' | 'pack' | 'vip' | 'scratch' | 'activate' | 'card';
export type CardTier = 'Silver' | 'Gold' | 'Diamond';
export const tiers = { Silver: { threshold: 0, daily: 10 }, Gold: { threshold: 250, daily: 20 }, Diamond: { threshold: 600, daily: 30 } } as const;
export const spinPrizes = [1, 3, 5, 10, 15, 20, 25, 50] as const;
export const scratchPrizes = [1, 2, 5, 10, 20, 30] as const;
export const has = (claims: Claim[], key: string) => claims.some(c => c.key === key);
export const count = (claims: Claim[], prefix: string) => claims.filter(c => c.key.startsWith(prefix)).length;
export const activeCard = (claims: Claim[]) => claims.find(c => c.key.startsWith('activate:'));
export const cardTier = (claims: Claim[]) => activeCard(claims)?.key.split(':')[1] as CardTier | undefined;
export const dayIndex = (start: string, end: string) => Math.round((Date.parse(end) - Date.parse(start)) / 86400000);
export const vipLevel = (points: number) => Math.min(8, Math.floor(points / 100));
export function getClaim(claims: Claim[], points: number, action: Action, date: string, value = '', roll = 0): Claim | null {
  const make = (key: string, label: string, amount: number) => has(claims, key) ? null : { key, date, label, amount };
  const pick = (prizes: readonly number[]) => prizes[Math.min(prizes.length - 1, Math.max(0, Math.floor(roll * prizes.length)))];
  switch (action) {
    case 'gift': return value.trim().toUpperCase() === 'TIGERWELCOME' ? make('gift', 'Gift Code', 50) : null;
    case 'free': return make('free', 'Welcome Points', 200);
    case 'spin': return count(claims,'spin:') < 7 ? make('spin:'+date, 'Lucky Spin', pick(spinPrizes)) : null;
    case 'scratch': return count(claims,'scratch:') < 30 ? make('scratch:'+date, 'Scratch Card', pick(scratchPrizes)) : null;
    case 'pot': return count(claims,'pot:') < 10 ? make('pot:'+date, 'Bonus Pot', 1) : null;
    case 'pack': {
      const threshold = Number(value);
      return [100,250,500,1000,2000].includes(threshold) && points >= threshold ? make('pack:'+threshold,'Gift Pack', Math.floor(threshold/10)) : null;
    }
    case 'vip': return vipLevel(points) >= 1 ? make('vip:'+date,'VIP Daily Reward',vipLevel(points)) : null;
    case 'activate': {
      const tier = value as CardTier;
      const current = activeCard(claims);
      if (!Object.prototype.hasOwnProperty.call(tiers,tier) || points < tiers[tier].threshold || (current && dayIndex(current.date,date) < 7)) return null;
      return make('activate:'+tier+':'+date, tier+' Card activated',0);
    }
    case 'card': {
      const current = activeCard(claims);
      const tier = cardTier(claims);
      if (!current || !tier || dayIndex(current.date,date) < 0 || dayIndex(current.date,date) >= 7) return null;
      return make('card:'+date, tier+' Card Daily Bonus',tiers[tier].daily);
    }
  }
}

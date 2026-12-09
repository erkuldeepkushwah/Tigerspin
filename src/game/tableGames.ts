export const ENTRY = 5;
export const BOT_NAMES = ['Neha', 'Ajmal', 'Pushkar'];
export const seatName = (seat: number) => seat === 0 ? 'You' : BOT_NAMES[seat - 1];
export const money = (value: number) => '₹' + value.toLocaleString('en-IN', { maximumFractionDigits: 2 });
export const cents = (n: number) => Math.round(n * 100) / 100;

function draw(count: number, take: number) {
  const pool = Array.from({ length: count }, (_, i) => i);
  for (let i = 0; i < take; i++) {
    const j = i + Math.floor(Math.random() * (count - i));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  return pool.slice(0, take);
}

export interface BombRound {
  id: string;
  move: number;
  mines: number[];
  opened: number[];
  status: 'playing' | 'lost' | 'paid';
  payout: number;
}
export function dealBombs(): BombRound {
  return { id: crypto.randomUUID(), move: 0, mines: draw(25, 3), opened: [], status: 'playing', payout: 0 };
}
export function bombOffer(count: number, room: number) {
  let amount = ENTRY;
  for (let i = 0; i < count; i++) amount *= (25 - i) / (22 - i);
  return count ? cents(Math.min(amount, Math.max(0, room))) : 0;
}
export function pickBombTile(round: BombRound, tile: number, room: number): BombRound {
  if (round.status !== 'playing' || !Number.isInteger(tile) || tile < 0 || tile >= 25 || round.opened.includes(tile)) return round;
  const opened = [...round.opened, tile];
  const next = { ...round, opened, move: round.move + 1 };
  if (round.mines.includes(tile)) return { ...next, status: 'lost' };
  if (opened.length === 22) return { ...next, status: 'paid', payout: bombOffer(22, room) };
  return next;
}

export const SUITS = ['♠', '♥', '♦', '♣'];
export const face = (card: number) => '23456789TJQKA'[card % 13].replace('T', '10');
const categories = ['High card', 'Pair', 'Colour', 'Sequence', 'Pure sequence', 'Trail'];
export function rankHand(cards: number[]) {
  const [a, b, c] = cards.map(card => card % 13 + 2).sort((x, y) => y - x);
  const flush = cards.every(card => Math.floor(card / 13) === Math.floor(cards[0] / 13));
  // AKQ is highest, A23 second, then KQJ down to 432.
  const run = a === 14 && b === 3 && c === 2 ? 13.5 : a === b + 1 && b === c + 1 ? a : 0;
  let group = 0, first = a, second = b, third = c;
  if (a === c) group = 5;
  else if (run) { group = flush ? 4 : 3; first = run; second = third = 0; }
  else if (flush) group = 2;
  else if (a === b || b === c) { group = 1; first = b; second = a === b ? c : a; third = 0; }
  return { label: categories[group], score: ((group * 16 + first) * 16 + second) * 16 + third };
}

export interface PattiRound {
  id: string;
  move: number;
  hands: number[][];
  live: number[];
  turn: number;
  seen: boolean[];
  pot: number;
  winners: number[];
  last: string;
  chipSeat: number | null;
  chipValue: number;
}
export function dealPatti(): PattiRound {
  const cards = draw(52, 12);
  return { id: crypto.randomUUID(), move: 0, hands: [0, 3, 6, 9].map(i => cards.slice(i, i + 3)),
    live: [0, 1, 2, 3], turn: 0, seen: [false, false, false, false], pot: ENTRY * 4,
    winners: [], last: 'Everyone posted ₹5 boot.', chipSeat: null, chipValue: ENTRY };
}
export type PattiAction = 'see' | 'bet' | 'pack' | 'show';
export function pattiMove(round: PattiRound, action: PattiAction): PattiRound {
  if (round.winners.length) return round;
  const seat = round.turn;
  const next = { ...round, move: round.move + 1, chipSeat: null as number | null };
  if (action === 'see') {
    if (round.seen[seat]) return round;
    next.seen = round.seen.map((seen, i) => seen || i === seat);
    return { ...next, last: seatName(seat) + ' checked the cards.' };
  }
  if (action === 'show') {
    if (round.live.length !== 2) return round;
    const best = Math.max(...round.live.map(i => rankHand(round.hands[i]).score));
    next.winners = round.live.filter(i => rankHand(round.hands[i]).score === best);
    next.last = 'Show';
    return next;
  }
  if (action === 'pack') {
    next.live = round.live.filter(i => i !== seat);
    next.last = seatName(seat) + ' packed.';
    if (next.live.length === 1) next.winners = [...next.live];
  } else {
    next.chipValue = round.seen[seat] ? 10 : 5;
    next.chipSeat = seat;
    next.pot += next.chipValue;
    next.last = seatName(seat) + ' played ' + money(next.chipValue) + '.';
  }
  next.turn = next.live.find(i => i > seat) ?? next.live[0];
  return next;
}
export function botMove(round: PattiRound): PattiAction {
  if (round.live.length === 2 && (round.move >= 12 || Math.random() < 0.4)) return 'show';
  if (!round.seen[round.turn] && Math.random() < 0.32) return 'see';
  if (round.move >= 18 || Math.random() < 0.22) return 'pack';
  return 'bet';
}

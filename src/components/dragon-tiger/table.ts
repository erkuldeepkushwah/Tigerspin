export const CHIPS = [1, 5, 10, 20] as const;
export type Chip = typeof CHIPS[number];
export type Side = 'Dragon' | 'Tie' | 'Tiger';
export const RETURNS: Record<Side, number> = { Dragon: 2, Tie: 9, Tiger: 2 };
export const BET_SECONDS = 15;
export const PRACTICE_STACK = 100;
export const SEAT_NAMES = ['Mei', 'Rani', 'Kai', 'Tara', 'Mira'] as const;

const SUITS = ['♠', '♥', '♦', '♣'] as const;
const FACES = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'];
export type Card = { rank: number; suit: typeof SUITS[number] };
export type Pair = [Card, Card];
export const face = (card: Card) => FACES[card.rank - 1];
export const winningSide = ([dragon, tiger]: Pair): Side =>
  dragon.rank === tiger.rank ? 'Tie' : dragon.rank > tiger.rank ? 'Dragon' : 'Tiger';

function randomIndex(length: number) {
  const buffer = new Uint32Array(1);
  const limit = 2 ** 32 - (2 ** 32 % length);
  do { crypto.getRandomValues(buffer); } while (buffer[0] >= limit);
  return buffer[0] % length;
}

export function deal(): Pair {
  const deck = Array.from({ length: 52 }, (_, index) => ({
    rank: index % 13 + 1, suit: SUITS[Math.floor(index / 13)],
  }));
  const [first] = deck.splice(randomIndex(deck.length), 1);
  return [first, deck[randomIndex(deck.length)]];
}

export type SeatPlay = { seat: number; side: Side; chip: Chip; second: number };

// Each computer seat makes one prediction independently of the cards.
export function planPracticeSeats(): SeatPlay[] {
  const choices: Side[] = ['Dragon', 'Tiger', 'Dragon', 'Tiger', 'Tie'];
  return SEAT_NAMES.flatMap((_, seat) => {
    const side = choices[randomIndex(choices.length)];
    const first = 1 + randomIndex(4);
    return [first, first + 3, first + 7].map(second => ({
      seat, side, chip: CHIPS[randomIndex(CHIPS.length)], second,
    }));
  }).sort((a, b) => a.second - b.second);
}

export type Wager = { side: Side; amount: number; chips: Chip[] };
export type Result = { round: number; cards: Pair; winner: Side; wager: Wager | null; returned: number };
export type Phase = 'open' | 'locked' | 'dragonUp' | 'bothUp' | 'result';
export type Table = {
  round: number; phase: Phase; deadline: number; seats: SeatPlay[]; cards: Pair | null;
  wager: Wager | null; lastWager: Wager | null; balance: number; score: number; history: Result[];
};

const duration: Record<Phase, number> = {
  open: BET_SECONDS * 1000, locked: 850, dragonUp: 1200, bothUp: 1000, result: 5000,
};

export function createTable(now = Date.now(), seats = planPracticeSeats()): Table {
  return {
    round: 1, phase: 'open', deadline: now + duration.open, seats, cards: null,
    wager: null, lastWager: null, balance: PRACTICE_STACK, score: 0, history: [],
  };
}

type Action =
  | { type: 'place'; side: Side; chip: Chip; now: number }
  | { type: 'repeat'; now: number }
  | { type: 'close'; round: number; cards: Pair; now: number }
  | { type: 'advance'; round: number; from: 'locked' | 'dragonUp' | 'bothUp'; now: number }
  | { type: 'next'; round: number; seats: SeatPlay[]; now: number };

export function updateTable(table: Table, action: Action): Table {
  const { wager, lastWager, balance } = table;
  if (action.type === 'place' || action.type === 'repeat') {
    if (table.phase !== 'open' || action.now >= table.deadline) return table;
    if (action.type === 'repeat') {
      if (wager || !lastWager || balance < lastWager.amount) return table;
      return { ...table, wager: lastWager, balance: balance - lastWager.amount };
    }
    if (wager && action.side !== wager.side) {
      return { ...table, wager: { ...wager, side: action.side } };
    }
    if (balance < action.chip) return table;
    return {
      ...table, balance: balance - action.chip,
      wager: {
        side: action.side, amount: (wager?.amount ?? 0) + action.chip,
        chips: [...(wager?.chips ?? []).slice(-7), action.chip],
      },
    };
  }

  if (action.round !== table.round || action.now < table.deadline) return table;
  if (action.type === 'next') {
    if (table.phase !== 'result') return table;
    return {
      ...table, round: table.round + 1, phase: 'open', deadline: action.now + duration.open,
      seats: action.seats, cards: null, wager: null, balance: balance || PRACTICE_STACK,
    };
  }
  if (action.type === 'close') {
    if (table.phase !== 'open') return table;
    return { ...table, cards: action.cards, phase: 'locked', deadline: action.now + duration.locked };
  }
  if (action.from !== table.phase || !table.cards) return table;
  if (action.from !== 'bothUp') {
    const phase = action.from === 'locked' ? 'dragonUp' : 'bothUp';
    return { ...table, phase, deadline: action.now + duration[phase] };
  }

  const winner = winningSide(table.cards);
  const correct = wager?.side === winner;
  const returned = correct ? wager.amount * RETURNS[winner] : 0;
  const result = { round: table.round, cards: table.cards, winner, wager, returned };
  return {
    ...table, phase: 'result', deadline: action.now + duration.result,
    balance: balance + returned, score: table.score + Number(correct), lastWager: wager ?? lastWager,
    history: [result, ...table.history].slice(0, 20),
  };
}

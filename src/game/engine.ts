import type { BombRound, PattiRound } from './tableGames';
import {
  BETS,
  DEFAULT_BALANCE,
  DEFAULT_BET_INDEX,
  type Grid,
  PAYLINES,
  STORAGE_KEY,
  SYMBOLS,
  TOTAL_SYMBOL_WEIGHT,
  WILD_ID,
} from './constants';

export const PRACTICE_BALANCE_CAP = 4999.99;

export function usesLimitedWins(balance: number, previouslyLimited: boolean): boolean {
  return balance >= 4000 || (balance > 3000 && previouslyLimited);
}

export interface WinningLine {
  lineIndex: number;
  rows: [number, number, number];
  symbolId: number;
  rate: number;
  color: string;
}

export interface SpinEvaluation {
  multiplier: number;
  totalWin: number;
  winningLines: WinningLine[];
  hitCells: Set<string>;
  isFullScreen: boolean;
  wildCount: number;
  hasWildLine: boolean;
  celebrationTier: 'super' | 'mega' | 'big' | null;
}

export type ScratchTicket = { id: string; prize: number; revealed: boolean; credited: number; remaining?: {id:string;prize:number}[]; batchSize?: number; position?: number; spent?: number; returned?: number };

export interface PersistedState {
  bombs?: BombRound;
  patti?: PattiRound;
  scratchTicket?: ScratchTicket;
  limitedWins: boolean;
  lossStreak: number;
  lastWin: number;
  lastSuccessfulWin: number;
  bonus: { remaining: number; collected: number };
  balance: number;
  betIndex: number;
  soundEnabled: boolean;
  turbo: boolean;
  hapticsEnabled: boolean;
}

export function drawSymbolIndex(): number {
  let r = Math.random() * TOTAL_SYMBOL_WEIGHT;
  for (let i = 0; i < SYMBOLS.length; i++) {
    r -= SYMBOLS[i].weight;
    if (r <= 0) return i;
  }
  return 0;
}

export function generateSpinGrid(): Grid {
  return [
    [drawSymbolIndex(), drawSymbolIndex(), drawSymbolIndex()],
    [drawSymbolIndex(), drawSymbolIndex(), drawSymbolIndex()],
    [drawSymbolIndex(), drawSymbolIndex(), drawSymbolIndex()],
  ];
}

// Scripted practice mode: virtual demo credits only, not a fair random gambling simulation.
export function generatePracticeGrid(lossStreak: number): Grid {
  const grid = generateSpinGrid();
  if (lossStreak < 3 || evaluateGrid(grid, 1).multiplier > 0) return grid;
  const regular = SYMBOLS.filter((symbol) => !symbol.isWild);
  const symbol = regular[Math.floor(Math.random() * regular.length)].id;
  const line = PAYLINES[Math.floor(Math.random() * PAYLINES.length)];
  line.rows.forEach((row, col) => { grid[col][row] = symbol; });
  return grid;
}

export function generateLimitedPracticeGrid(win: boolean): Grid {
  const offset = Math.floor(Math.random() * 3);
  const [first, second, third] = [1 + offset, 1 + (offset + 1) % 3, 1 + (offset + 2) % 3];
  if (!win) return [[first, first, first], [second, second, second], [third, third, third]];
  const twoTimes = SYMBOLS.find(symbol => !symbol.isWild && symbol.rate === 2)!.id;
  const grid: Grid = [[first, first, first], [second, second, second], [third, third, third]];
  const row = Math.floor(Math.random() * 3);
  grid.forEach(column => { column[row] = twoTimes; });
  return grid;
}

export function evaluateGrid(grid: Grid, bet: number): SpinEvaluation {
  let multiplier = 0;
  const winningLines: WinningLine[] = [];
  const hitCells = new Set<string>();

  for (const line of PAYLINES) {
    const [r0, r1, r2] = line.rows;
    const cells = [grid[0][r0], grid[1][r1], grid[2][r2]];
    if (cells.every((id) => id === cells[0])) {
      const symbolId = cells[0];
      const rate = SYMBOLS[symbolId].rate;
      multiplier += rate;
      winningLines.push({
        lineIndex: line.index,
        rows: line.rows,
        symbolId,
        rate,
        color: line.color,
      });
      hitCells.add(`0-${r0}`);
      hitCells.add(`1-${r1}`);
      hitCells.add(`2-${r2}`);
    }
  }

  const flat = [...grid[0], ...grid[1], ...grid[2]];
  const wildCount = flat.filter((id) => id === WILD_ID).length;
  const hasWildLine = winningLines.some((line) => line.symbolId === WILD_ID);
  const isFullScreen = wildCount === 9;

  if (isFullScreen && multiplier > 0) {
    multiplier = 250;
  }

  const totalWin = Math.round(multiplier * bet * 100) / 100;
  const celebrationTier =
    isFullScreen ? 'super' : hasWildLine ? 'mega' : multiplier > 0 ? 'big' : null;

  return {
    multiplier,
    totalWin,
    winningLines,
    hitCells,
    isFullScreen,
    wildCount,
    hasWildLine,
    celebrationTier,
  };
}

export function loadPersistedState(): PersistedState {
  const fallback: PersistedState = {
    limitedWins: false, lossStreak: 0,
    lastWin: 0, lastSuccessfulWin: 0, bonus: { remaining: 0, collected: 0 },
    balance: DEFAULT_BALANCE,
    betIndex: DEFAULT_BET_INDEX,
    soundEnabled: true,
    turbo: false,
    hapticsEnabled: true,
  };

  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) { savePersistedState(fallback); return fallback; }
    const parsed = JSON.parse(raw) as Partial<{
      lastWin: number; lastSuccessfulWin: number; remaining: number; collected: number;
      limitedWins: boolean; lossStreak: number;
      bal: number;
      bi: number;
      snd: boolean;
      turbo: boolean;
      haptics: boolean;
      scratchTicket: ScratchTicket;
      bombs: BombRound;
      patti: PattiRound;
    }>;

    const balance =
      typeof parsed.bal === 'number' && Number.isFinite(parsed.bal) && parsed.bal >= 0
        ? Math.min(PRACTICE_BALANCE_CAP, Math.round(parsed.bal * 100) / 100)
        : fallback.balance;

    const betIndex =
      typeof parsed.bi === 'number' &&
      Number.isInteger(parsed.bi) &&
      parsed.bi >= 0 &&
      parsed.bi < BETS.length
        ? parsed.bi
        : fallback.betIndex;

    const nonnegative = (n: number | undefined) => typeof n === "number" && Number.isFinite(n) && n >= 0 ? n : 0;
    const limitedWins = usesLimitedWins(balance, parsed.limitedWins === true);
    return {
      bombs: parsed.bombs,
      patti: parsed.patti,
      scratchTicket: validScratchTicket(parsed.scratchTicket),
      limitedWins,
      lossStreak: Math.min(3, Math.floor(nonnegative(parsed.lossStreak))),
      lastWin: nonnegative(parsed.lastWin), lastSuccessfulWin: nonnegative(parsed.lastSuccessfulWin),
      bonus: limitedWins ? fallback.bonus : {remaining: Math.min(10, Math.floor(nonnegative(parsed.remaining))), collected: Math.min(9, Math.floor(nonnegative(parsed.collected)))},
      balance,
      betIndex,
      soundEnabled: typeof parsed.snd === 'boolean' ? parsed.snd : fallback.soundEnabled,
      turbo: typeof parsed.turbo === 'boolean' ? parsed.turbo : fallback.turbo,
      hapticsEnabled:
        typeof parsed.haptics === 'boolean' ? parsed.haptics : fallback.hapticsEnabled,
    };
  } catch {
    return fallback;
  }
}

export function savePersistedState(state: PersistedState): boolean {
  try {
    let previous: Partial<PersistedState> = {};
    try { previous = JSON.parse(localStorage.getItem(STORAGE_KEY) || '{}') || {}; } catch { /* Replace invalid stored data. */ }
    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({
        bombs: state.bombs ?? previous.bombs,
        patti: state.patti ?? previous.patti,
        scratchTicket: state.scratchTicket ?? validScratchTicket(previous?.scratchTicket),
        bal: Math.min(PRACTICE_BALANCE_CAP, Math.round(state.balance * 100) / 100),
        limitedWins: state.limitedWins,
        lossStreak: state.lossStreak,
        lastWin: state.lastWin, lastSuccessfulWin: state.lastSuccessfulWin,
        remaining: state.bonus.remaining, collected: state.bonus.collected,
        bi: state.betIndex,
        snd: state.soundEnabled,
        turbo: state.turbo,
        haptics: state.hapticsEnabled,
      }),
    );
    return true;
  } catch {
    return false;
  }
}

export const SCRATCH_PRICE = 5;
export const SCRATCH_MAX_CARDS = 5;
export const SCRATCH_RETURN_CAP = 1.25;
export const walletScratchPrizes = [0,1] as const;

function validScratchTicket(ticket: unknown): ScratchTicket | undefined {
  if (!ticket || typeof ticket !== 'object') return undefined;
  const t = ticket as ScratchTicket;
  // Preserve purchases made before the new ₹0/₹1 reward rules.
  if (typeof t.id !== 'string' || ![0,1,2,5,10,20,30].includes(t.prize) ||
      typeof t.revealed !== 'boolean' || !Number.isFinite(t.credited) || t.credited < 0 || t.credited > t.prize) return undefined;
  const remaining = Array.isArray(t.remaining) ? t.remaining.filter(x=>x && typeof x.id==='string' && [0,1].includes(x.prize)).slice(0,4) : [];
  return {...t,remaining};
}

export function purchaseScratchCard(state: PersistedState, id: string, roll: number | number[], reserved = 0, quantity = 1): PersistedState | null {
  const old=state.scratchTicket;
  if (!Number.isInteger(quantity) || quantity<1 || quantity>SCRATCH_MAX_CARDS ||
      (old && (!old.revealed || old.remaining?.length)) || state.balance-reserved<SCRATCH_PRICE*quantity) return null;
  const rolls=Array.isArray(roll)?roll:[roll];
  if(rolls.length!==quantity || rolls.some(r=>!Number.isFinite(r)))return null;
  const spent=(old?.spent??0)+SCRATCH_PRICE*quantity;
  const returned=old?.returned??0;
  let allowance=Math.max(0,Math.floor(spent*SCRATCH_RETURN_CAP-returned));
  const cards=rolls.map((r,i)=>{
    const prize=r>=.5&&allowance>0?1:0;
    allowance-=prize;
    return {id:i===0?id:id+'-'+(i+1),prize};
  });
  const [first,...remaining]=cards;
  return {...state,balance:Math.round((state.balance-SCRATCH_PRICE*quantity)*100)/100,
    scratchTicket:{...first,revealed:false,credited:0,remaining,batchSize:quantity,position:1,spent,returned}};
}

export function revealScratchCard(state: PersistedState, id: string): PersistedState | null {
  const ticket=state.scratchTicket;
  if(!ticket||ticket.id!==id||ticket.revealed)return null;
  const balance=Math.min(PRACTICE_BALANCE_CAP,Math.round((state.balance+ticket.prize)*100)/100);
  const credited=Math.round((balance-state.balance)*100)/100;
  return {...state,balance,scratchTicket:{...ticket,revealed:true,credited,returned:ticket.spent===undefined?undefined:(ticket.returned??0)+credited}};
}

export function nextScratchCard(state: PersistedState): PersistedState | null {
  const ticket=state.scratchTicket;
  if(!ticket?.revealed||!ticket.remaining?.length)return null;
  const [next,...remaining]=ticket.remaining;
  return {...state,scratchTicket:{...ticket,...next,revealed:false,credited:0,remaining,position:(ticket.position??1)+1}};
}

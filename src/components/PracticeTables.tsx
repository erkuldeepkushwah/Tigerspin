import { useCallback, useEffect, useRef, useState, type CSSProperties } from 'react';
import { ArrowLeft, Check, LockKeyhole, Wallet } from 'lucide-react';
import { loadPersistedState, PRACTICE_BALANCE_CAP, savePersistedState, type PersistedState } from '../game/engine';
import { STORAGE_KEY } from '../game/constants';
import { ENTRY, SUITS, bombOffer, botMove, cents, dealBombs, dealPatti, face, money, pattiMove, pickBombTile, rankHand, seatName, type PattiAction } from '../game/tableGames';
import { useTableAudio } from './useTableAudio';
import './practiceTables.css';

type Table = 'bombs' | 'patti';
type Props = { onLobby: () => void; reserved: number; lowerMusic: (lower: boolean) => void };
type Change = { next: PersistedState; cost?: number; payout?: number };

function useTable(table: Table, reserved: number) {
  const [wallet, sync] = useState(loadPersistedState);
  const [error, setError] = useState('');
  const current = wallet[table];
  const id = current?.id, move = current?.move;
  useEffect(() => {
    const refresh = (e: StorageEvent) => { if (e.key === STORAGE_KEY || !e.key) sync(loadPersistedState()); };
    window.addEventListener('storage', refresh);
    return () => window.removeEventListener('storage', refresh);
  }, []);
  const apply = useCallback(async (transition: (wallet: PersistedState) => Change | undefined) => {
    const commit = () => {
      const state = loadPersistedState();
      const round = state[table];
      if (round?.id !== id || round?.move !== move) { sync(state); return false; }
      const change = transition(state);
      if (!change) return false;
      const { next, cost = 0, payout = 0 } = change;
      if (cost && cents(state.balance - reserved) < cost) {
        setError('Available practice balance is too low.');
        return false;
      }
      next.balance = Math.min(PRACTICE_BALANCE_CAP, cents(state.balance - cost + payout));
      if (!savePersistedState(next)) { setError('Enable browser storage to save this round.'); return false; }
      sync(next);
      setError('');
      return true;
    };
    return navigator.locks ? navigator.locks.request('tiger-practice-tables', commit) : commit();
  }, [table, id, move, reserved]);
  return { wallet, apply, error, available: Math.max(0, cents(wallet.balance - reserved)) };
}

function Header({ title, available, onLobby }: { title: string; available: number; onLobby: () => void }) {
  return <header className="pt-header"><button onClick={onLobby} aria-label="Back to lobby"><ArrowLeft /></button>
    <h1>{title}</h1><div className="pt-wallet"><Wallet size={16}/><span><small>Practice balance</small>{money(available)}</span></div></header>;
}

export function Bombs({ onLobby, reserved, lowerMusic }: Props) {
  const { wallet, apply, error, available } = useTable('bombs', reserved);
  const { playEffect } = useTableAudio(lowerMusic);
  const round = wallet.bombs;
  const playing = round?.status === 'playing';
  const count = round?.opened.filter(tile => !round.mines.includes(tile)).length ?? 0;
  const offer = bombOffer(count, PRACTICE_BALANCE_CAP - wallet.balance);
  const start = () => apply(state => ({ next: { ...state, bombs: dealBombs() }, cost: ENTRY }));
  async function pick(tile: number) {
    const ok = await apply(state => {
      const old = state.bombs!;
      const bombs = pickBombTile(old, tile, PRACTICE_BALANCE_CAP - state.balance);
      if (old === bombs) return;
      return { next: { ...state, bombs }, payout: bombs.payout };
    });
    if (ok) playEffect(round!.mines.includes(tile) ? 'timer-end' : 'single-coin');
  }
  async function collect() {
    const ok = await apply(state => {
      const old = state.bombs!;
      if (old.status !== 'playing' || !old.opened.length) return;
      const payout = bombOffer(old.opened.length, PRACTICE_BALANCE_CAP - state.balance);
      return { next: { ...state, bombs: { ...old, move: old.move + 1, status: 'paid', payout } }, payout };
    });
    if (ok) playEffect('coin-bag');
  }
  return <main className="pt-screen pt-bombs"><section className="pt-shell">
    <Header title="Bombs" available={available} onLobby={onLobby}/>
    <div className="pt-board-head">
      <span><i className="pt-bomb-icon" aria-hidden="true"/>3 bombs</span>
      <strong aria-label={count + ' of 22 diamonds'}><i className="pt-diamond-icon" aria-hidden="true"/>{count} / 22</strong>
    </div>
    <div className="pt-grid">{Array.from({ length: 25 }, (_, tile) => {
      const opened = round?.opened.includes(tile);
      const mine = round?.mines.includes(tile) && !playing;
      const kind = mine ? 'bomb' : opened ? 'gem' : 'hidden';
      return <button key={tile} className={'pt-tile pt-' + kind} disabled={!playing || opened}
        aria-label={`Tile ${tile + 1}, ${kind}`} onClick={() => void pick(tile)} />;
    })}</div>
    <div className="pt-bomb-result" role="status">
      <span>{round?.status === 'paid' ? 'Collected' : round?.status === 'lost' ? 'Bomb hit' :
        playing && count ? 'Cash out value' : playing ? 'Pick a tile' : 'Round entry'}</span>
      <strong>{round?.status === 'paid' ? money(round.payout) : round?.status === 'lost' ? '₹0' :
        playing && count ? money(offer) : playing ? 'Find a diamond' : money(ENTRY)}</strong>
      {playing && count > 0 && <small>{(offer / ENTRY).toFixed(2)}×</small>}
    </div>
    {error && <p role="alert">{error}</p>}
    {playing ? <button className="pt-primary" disabled={!count} onClick={collect}>Cash Out · {money(offer)}</button>
      : <button className="pt-primary" disabled={available < ENTRY} onClick={start}>Play for ₹5</button>}
    {!playing && available < ENTRY && <small>₹5 practice balance needed to play.</small>}
  </section></main>;
}

function Cards({ cards, visible }: { cards: number[]; visible: boolean }) {
  return <div className="pt-cards" aria-label={visible ? 'Hand' : 'Face-down cards'}>{cards.map((card, i) => {
    const suit = Math.floor(card / 13);
    return <span key={i} className={visible ? 'pt-card' : 'pt-card pt-card-back'} data-red={suit === 1 || suit === 2}>
      {visible && <>{face(card)}<b>{SUITS[suit]}</b></>}</span>;
  })}</div>;
}
export function TeenPatti({ onLobby, reserved, lowerMusic }: Props) {
  const { wallet, apply, available, error } = useTable('patti', reserved);
  const { playChipThrow, playEffect } = useTableAudio(lowerMusic);
  const round = wallet.patti;
  const done = !!round?.winners.length;
  const myTurn = !!round && !done && round.turn === 0;
  const play = useCallback((action: PattiAction) => apply(state => {
    const old = state.patti!;
    const patti = pattiMove(old, action);
    if (old === patti) return;
    const cost = old.turn === 0 && action === 'bet' ? patti.chipValue : 0;
    const payout = patti.winners.includes(0) ? Math.min(cents(patti.pot / patti.winners.length), cents(PRACTICE_BALANCE_CAP - state.balance + cost)) : 0;
    if (patti.winners.length) {
      patti.last = patti.winners.includes(0) ? (patti.winners.length > 1 ? 'Split pot' : 'You won') + ' · ' + money(payout) + ' credited.' :
        patti.winners.map(seatName).join(' & ') + (patti.winners.length > 1 ? ' split ' : ' won ') + money(patti.pot) + '.';
    }
    return { next: { ...state, patti }, cost, payout };
  }), [apply]);
  useEffect(() => {
    if (!round || done || round.turn === 0) return;
    const timer = window.setTimeout(() => void play(botMove(round)), 1000);
    return () => window.clearTimeout(timer);
  }, [round, done, play]);
  const sounded = useRef(round && round.id + ':' + round.move);
  useEffect(() => {
    if (!round) return;
    const key = round.id + ':' + round.move;
    if (key === sounded.current) return;
    sounded.current = key;
    if (!round.move || round.chipSeat !== null) playChipThrow(round.chipSeat !== null && round.chipSeat !== 0);
    else if (round.winners.length) playEffect('card-flip');
  }, [round, playChipThrow, playEffect]);
  const start = () => apply(state => ({ next: { ...state, patti: dealPatti() }, cost: ENTRY }));
  const cost = round?.seen[0] ? 10 : 5;
  const chipSeats = round?.move === 0 ? [0, 1, 2, 3] : round?.chipSeat != null ? [round.chipSeat] : [];
  return <main className="pt-screen pt-patti"><section className="pt-shell">
    <Header title="Teen Patti" available={available} onLobby={onLobby}/>
    <div className="pt-felt">
      {[1, 2, 3].map(seat => <div key={seat} className={'pt-seat pt-seat-' + seat}
        data-packed={round && !round.live.includes(seat)} data-turn={round && !done && round.turn === seat}>
        <img src={'/assets/PNG/profile-' + seatName(seat).toLowerCase() + '.webp'} alt=""/>
        <b>{seatName(seat)}</b><small>{round && !round.live.includes(seat) ? 'Packed · Bot' : 'Bot'}</small>
        <Cards cards={round?.hands[seat] ?? [0, 1, 2]} visible={done && round!.live.length > 1 && round!.live.includes(seat)}/>
      </div>)}
      <div className="pt-pot"><span>Table pot</span><strong>{money(round?.pot ?? 0)}</strong></div>
      <div className="pt-hand"><Cards cards={round?.hands[0] ?? [0, 1, 2]} visible={!!round && (round.seen[0] || (done && round.live.includes(0)))}/>
        <b>{round && !round.live.includes(0) ? 'You · Packed' : round && (round.seen[0] || (done && round.live.includes(0))) ? rankHand(round.hands[0]).label : 'Your hand'}</b></div>
      {chipSeats.map(seat => <img key={round!.id + '-' + round!.move + '-' + seat} alt="" className={'pt-flying-chip pt-from-' + seat}
        style={{ '--delay': round!.move === 0 ? seat * 65 + 'ms' : '0ms' } as CSSProperties}
        src={'/assets/PNG/chip-' + round!.chipValue + '.webp'}/>)}
    </div>
    <p className="pt-status" role="status">{error || (round ? round.last : 'Four seats · ₹5 boot per player')}</p>
    {(!round || done) ? <button className="pt-primary" onClick={start} disabled={available < ENTRY}>{available < ENTRY ? '₹5 balance needed' : 'Deal cards · ₹5'}</button> :
      <><div className="pt-turn">{myTurn ? 'Your turn' : seatName(round.turn) + '’s turn'}</div>
      <div className="pt-actions">
        <button disabled={!myTurn} onClick={() => void play('pack')}>Pack</button>
        <button disabled={!myTurn || round.seen[0]} onClick={() => void play('see')}>{round.seen[0] ? <><Check size={14}/> Seen</> : <><LockKeyhole size={14}/> See cards</>}</button>
        <button className="pt-primary" disabled={!myTurn || available < cost} onClick={() => void play('bet')}>{round.seen[0] ? 'Chaal' : 'Blind'} · {money(cost)}</button>
        {round.live.length === 2 && <button disabled={!myTurn} onClick={() => void play('show')}>Show</button>}
      </div></>}
  </section></main>;
}

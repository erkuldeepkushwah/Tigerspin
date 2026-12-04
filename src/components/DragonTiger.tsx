import { useEffect, useReducer, useRef, useState } from 'react';
import { BookOpen, ChartNoAxesCombined, CircleHelp, Coins, Crown, DoorOpen, Hourglass, List, RotateCcw, Settings, Trophy, UsersRound, Volume2, VolumeX, X } from 'lucide-react';
import { BetZone, ChipFace, OutcomeMark, PlayingCard, SeatBadge } from './dragon-tiger/TablePieces';
import { BET_SECONDS, CHIPS, createTable, deal, face, planPracticeSeats, PRACTICE_STACK, RETURNS, SEAT_NAMES, updateTable, type Chip, type Side } from './dragon-tiger/table';
import './dragon-tiger/table.css';

type Props = { onLobby: () => void; musicEnabled: boolean; onToggleMusic: () => void };
type Sheet = 'menu' | 'rules' | 'history' | 'seats';
const sheetTitles: Record<Sheet, string> = { menu: 'Table menu', rules: 'How to play', history: 'Round history', seats: 'Practice seats' };
const format = (n: number) => n.toLocaleString('en-IN');

export default function DragonTiger({ onLobby, musicEnabled, onToggleMusic }: Props) {
  const [table, dispatch] = useReducer(updateTable, undefined, () => createTable());
  const [chip, setChip] = useState<Chip>(1);
  const [clock, setClock] = useState(Date.now);
  const [sheet, setSheet] = useState<Sheet | null>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const { round, phase, deadline, wager, balance, history } = table;
  const open = phase === 'open';

  // A bet, a menu action or a chip selection must never extend the betting window.
  useEffect(() => {
    const atEnd = () => {
      const now = Date.now();
      if (phase === 'open') dispatch({ type: 'close', now, round, cards: deal() });
      else if (phase === 'result') dispatch({ type: 'next', now, round, seats: planPracticeSeats() });
      else dispatch({ type: 'advance', now, round, from: phase });
    };
    const timeout = window.setTimeout(atEnd, Math.max(0, deadline - Date.now()) + 1);
    const interval = phase === 'open' ? window.setInterval(() => setClock(Date.now()), 250) : undefined;
    return () => { window.clearTimeout(timeout); window.clearInterval(interval); };
  }, [round, phase, deadline]);

  useEffect(() => {
    const node = dialog.current;
    if (sheet && node && !node.open) node.showModal();
  }, [sheet]);

  const seconds = Math.min(BET_SECONDS, Math.max(0, Math.ceil((deadline - clock) / 1000)));
  const elapsed = open ? BET_SECONDS - seconds : BET_SECONDS;
  const plays = table.seats.filter(play => play.second <= elapsed);
  const result = phase === 'result' ? history[0] : null;
  const leftUp = phase === 'dragonUp' || phase === 'bothUp' || phase === 'result';
  const rightUp = phase === 'bothUp' || phase === 'result';
  const status = open ? 'Bet time' : phase === 'locked' ? 'Bets closed' : result ? (result.winner === 'Tie' ? 'It’s a tie!' : result.winner + ' wins!') : 'Showdown';
  const repeatReady = open && !wager && !!table.lastWager && balance >= table.lastWager.amount;
  const feedback = result ? !wager ? 'Round complete' : result.returned ? `Correct pick · +1 point · ${format(result.returned)} chips returned` : 'Next round starts shortly'
    : wager ? `Your pick · ${wager.side} · ${format(wager.amount)} chips` : open ? 'Select a chip, then tap a side' : 'Comparing the two cards';

  function zone(side: Side) {
    const peers = plays.filter(p => p.side === side);
    const own = wager?.side === side ? wager : null;
    const chips = peers.map(p => ({ key: `seat-${p.seat}-${p.second}`, value: p.chip }));
    own?.chips.forEach((value, i) => chips.push({ key: `you-${i}`, value }));
    return <BetZone side={side} total={peers.reduce((sum, p) => sum + p.chip, own?.amount ?? 0)}
      yours={own?.amount ?? 0} chips={chips} winner={result?.winner === side}
      disabled={!open || (balance < chip && (!wager || wager.side === side))}
      onPlace={() => dispatch({ type: 'place', now: Date.now(), side, chip })} />;
  }

  function seat(index: number) {
    if (index < 0) return <SeatBadge name="You" portrait={-1} amount={wager?.amount ?? 0} returned={result?.returned ?? 0} />;
    const bets = plays.filter(p => p.seat === index);
    const amount = bets.reduce((sum, p) => sum + p.chip, 0);
    return <SeatBadge name={SEAT_NAMES[index]} portrait={index} amount={amount}
      returned={result && bets[0]?.side === result.winner ? amount * RETURNS[result.winner] : 0} />;
  }

  return <main className="dt-page" aria-label="Dragon Tiger practice game">
    <div className="dt-cabinet">
      <header className="dt-arena">
        <div className="dt-arena-toolbar">
          <button type="button" className="dt-round-button dt-menu-trigger" aria-label="Open table menu" onClick={() => setSheet('menu')}><List /></button>
          <div className="dt-nameplate"><span>Practice table</span><h1>Dragon Tiger</h1></div>
          <button type="button" className="dt-score" onClick={() => setSheet('history')} aria-label={`${table.score} correct predictions. View round history`}>
            <Trophy /><span><small>Score</small><b>{format(table.score)}</b></span>
          </button>
        </div>
        <div className="dt-deal">
          <PlayingCard side="Dragon" card={leftUp && table.cards ? table.cards[0] : null} lit={!!result && result.winner !== 'Tiger'} />
          <strong className="dt-vs" aria-label="versus">VS</strong>
          <PlayingCard side="Tiger" card={rightUp && table.cards ? table.cards[1] : null} lit={!!result && result.winner !== 'Dragon'} />
        </div>
      </header>

      <div className="dt-board">
        <div className={`dt-status ${open && seconds <= 3 ? 'is-urgent' : ''}`}>
          {open ? <Hourglass aria-hidden="true" /> : <Crown aria-hidden="true" />}
          <strong role="status">{status}</strong>{open && <b className="dt-count" aria-label={seconds + ' seconds left'}>{String(seconds).padStart(2, '0')}</b>}
        </div>
        <div className="dt-road">
          <span className="dt-road-label">Last<br />rounds</span>
          <div className="dt-road-slots" aria-label="Recent results, oldest to newest">
            {history.slice(0, 9).reverse().map(entry => <OutcomeMark key={entry.round} side={entry.winner} />)}
            {Array.from({ length: Math.max(0, 9 - history.length) }, (_, i) => <i key={'empty' + i} aria-hidden="true" />)}
          </div>
          <button type="button" className="dt-history-button" aria-label="View round history" onClick={() => setSheet('history')}><ChartNoAxesCombined /></button>
        </div>

        <div className="dt-centre">
          <div className="dt-fields">
            {zone('Tie')}{zone('Dragon')}{zone('Tiger')}
            <div className="dt-seats" aria-hidden="true">
              {[-1, 0, 1, 2, 3, 4].map(index => <div key={index}>{seat(index)}</div>)}
            </div>
            {open && <div key={round} className="dt-start-banner" aria-hidden="true"><strong>Start Betting</strong></div>}
          </div>
          <div className="dt-period"><span>Period</span> <b>{String(round).padStart(6, '0')}</b></div>
          <p className="dt-feedback" role="status">{feedback}</p>
        </div>

        <div className="dt-utilities">
          <button type="button" className="dt-utility dt-rules-trigger" onClick={() => setSheet('rules')} aria-label="How to play"><BookOpen /></button>
          <button type="button" className="dt-utility" onClick={() => setSheet('seats')} aria-label="View practice seats"><UsersRound /></button>
          <div className="dt-wallet" aria-label={`${balance} practice chips available`}><Coins /><span><small>Practice chips</small><b>{format(balance)}</b></span></div>
          <button type="button" className="dt-utility" onClick={onToggleMusic} aria-label="Background music" aria-pressed={musicEnabled}>{musicEnabled ? <Volume2 /> : <VolumeX />}</button>
          <button type="button" className="dt-utility dt-settings-trigger" onClick={() => setSheet('menu')} aria-label="Table settings"><Settings /></button>
        </div>
      </div>
      <footer className="dt-tray" aria-label="Choose a practice chip">
        {CHIPS.map(value => <button type="button" key={value} className="dt-chip-button" aria-pressed={chip === value}
          aria-label={`Select ${value} chip`} disabled={!open || balance < value} onClick={() => setChip(value)}><ChipFace value={value} /></button>)}
        <button type="button" className="dt-rebet" disabled={!repeatReady} onClick={() => dispatch({ type: 'repeat', now: Date.now() })}><RotateCcw /><strong>Rebet</strong></button>
      </footer>
      {open && <div key={round} className="dt-round-intro" aria-hidden="true"><b>VS</b></div>}
    </div>

    {sheet && <dialog className="dt-dialog" ref={dialog} aria-labelledby="dt-dialog-title" onClose={() => setSheet(null)}
      onClick={event => { if (event.target === event.currentTarget) dialog.current?.close(); }}>
      <div className="dt-sheet">
        <header><h2 id="dt-dialog-title">{sheetTitles[sheet]}</h2><button type="button" autoFocus aria-label="Close panel" onClick={() => dialog.current?.close()}><X /></button></header>
        {sheet === 'menu' && <div className="dt-menu-list">
          <button onClick={() => setSheet('rules')}><CircleHelp />How to play</button>
          <button onClick={() => setSheet('history')}><ChartNoAxesCombined />Round history</button>
          <button onClick={() => setSheet('seats')}><UsersRound />Practice seats</button>
          <button onClick={onToggleMusic} aria-pressed={musicEnabled}>{musicEnabled ? <Volume2 /> : <VolumeX />}Music <strong>{musicEnabled ? 'On' : 'Off'}</strong></button>
          <button onClick={onLobby}><DoorOpen />Back to lobby</button>
        </div>}
        {sheet === 'rules' && <div className="dt-help">
          <p>Pick the higher card, or choose <b>Tie</b> for equal ranks. Ace is low and King is high. Suits have equal value. Each round draws two different cards from a fresh deck of 52.</p>
          <p>Choose a chip and tap a side during the 15-second timer. Tap again to add chips. Tap another side to move your entire pick. <b>Rebet</b> repeats your last stake in a new round.</p>
          <dl><div><dt>Dragon or Tiger</dt><dd>2× your stake</dd></div><div><dt>Tie</dt><dd>9× your stake</dd></div></dl>
          <p>A correct prediction earns one score point. The chip return includes your stake. This table starts with {PRACTICE_STACK} free practice chips and refills an empty stack on the next round. Chips stay at this table and have no cash value.</p>
        </div>}
        {sheet === 'history' && <div className="dt-help">
          <p><b>{table.score}</b> correct predictions this session · Last 20 rounds</p>
          {!history.length ? <p>The first result appears after the cards are revealed.</p> : <ol className="dt-history-list">
            {history.map(entry => <li key={entry.round}><OutcomeMark side={entry.winner} /><span><b>{entry.winner === 'Tie' ? 'Tie' : entry.winner + ' wins'}</b>
              <small>Period {String(entry.round).padStart(6, '0')}</small></span>
              <span className="dt-history-cards" aria-label="Dragon then Tiger">{entry.cards.map((c, i) => <b key={i} className={'♥♦'.includes(c.suit) ? 'red' : ''}>{face(c)}{c.suit}</b>)}</span>
            </li>)}
          </ol>}
        </div>}
        {sheet === 'seats' && <div className="dt-help">
          <p>You share this practice table with five computer-controlled seats.</p>
          <ul className="dt-roster">{[-1, 0, 1, 2, 3, 4].map(index => {
            const bets = plays.filter(p => p.seat === index);
            const side = index < 0 ? wager?.side : bets[0]?.side;
            const amount = index < 0 ? wager?.amount : bets.reduce((sum, p) => sum + p.chip, 0);
            return <li key={index}><b>{index < 0 ? 'You' : SEAT_NAMES[index]}</b><span>{side ? `${side} · ${amount} chips` : 'Waiting'}</span></li>;
          })}</ul>
        </div>}
      </div>
    </dialog>}
  </main>;
}

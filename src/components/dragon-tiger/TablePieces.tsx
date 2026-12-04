import type { CSSProperties } from 'react';
import { Crown, UserRound } from 'lucide-react';
import { face, RETURNS, type Card, type Chip, type Side } from './table';

const suitNames = { '♠': 'spades', '♦': 'diamonds', '♥': 'hearts', '♣': 'clubs' };

export function PlayingCard({ card, side, lit }: { card: Card | null; side: string; lit: boolean }) {
  const label = card ? `${side}, ${face(card)} of ${suitNames[card.suit]}` : `${side}, face down`;
  return <div className={`dt-card-slot ${lit ? 'is-lit' : ''}`} role="img" aria-label={label}>
    <div className={`dt-card-flip ${card ? 'is-up' : ''}`} aria-hidden="true">
      <div className="dt-card-side dt-card-back" />
      <div className={`dt-card-side dt-card-front ${card && '♥♦'.includes(card.suit) ? 'red' : ''}`}>
        {card && <>
          <b className="dt-card-corner">{face(card)}<small>{card.suit}</small></b>
          <span className="dt-card-pip">{card.rank > 10 && <Crown />} {card.suit}</span>
          <b className="dt-card-corner bottom">{face(card)}</b>
        </>}
      </div>
    </div>
  </div>;
}

export function ChipFace({ value }: { value: Chip }) {
  return <span aria-hidden="true" className={`dt-token dt-token-${value}`}>
    <span className="dt-token-core"><b>{value}</b><small>CHIP</small></span>
  </span>;
}

export type TableChip = { key: string; value: Chip };
const positions = [
  [49, 50], [66, 42], [34, 36], [58, 69], [41, 76], [71, 67], [26, 58],
  [48, 28], [57, 46], [38, 54], [62, 25], [31, 77], [53, 76], [69, 55], [46, 59],
];

type ZoneProps = {
  side: Side; total: number; yours: number; chips: TableChip[];
  disabled: boolean; winner: boolean; onPlace: () => void;
};

export function BetZone({ side, total, yours, chips, disabled, winner, onPlace }: ZoneProps) {
  const tie = side === 'Tie';
  return <button type="button" className={`dt-zone dt-zone-${side.toLowerCase()}${winner ? ' is-winner' : ''}${yours ? ' has-pick' : ''}`}
    disabled={disabled} onClick={onPlace} aria-pressed={yours > 0}
    aria-label={`${side}, ${RETURNS[side]} times return, ${total} chips on table, ${yours} yours`}>
    {!tie && <span className="dt-beast" aria-hidden="true" />}
    <span className="dt-zone-pool"><small>Table</small> <b>{total.toLocaleString('en-IN')}</b></span>
    <span className="dt-zone-title"><strong>{side}</strong><span>1 : {RETURNS[side]}</span></span>
    <span className="dt-zone-mine">You <b>{yours.toLocaleString('en-IN')}</b></span>
    <span className="dt-pile" aria-hidden="true">
      {chips.slice(-positions.length).map(({ key, value }, i) =>
        <span key={key} style={{ left: positions[i][0] + '%', top: positions[i][1] + '%', '--tilt': (i * 17 % 31 - 15) + 'deg' } as CSSProperties}>
          <ChipFace value={value} />
        </span>)}
    </span>
    {winner && <span className="dt-win-sheen" aria-hidden="true" />}
  </button>;
}

export function SeatBadge({ name, portrait, amount, returned }: { name: string; portrait: number; amount: number; returned: number }) {
  return <div className={`dt-seat ${returned ? 'is-winning' : ''}${portrait < 0 ? ' dt-seat-you' : ''}`} aria-hidden="true">
    <span className="dt-seat-wings" />
    <span className="dt-seat-ring">{portrait < 0 ? <UserRound /> :
      <span className="dt-seat-portrait" style={{ backgroundPositionX: portrait * 25 + '%' }} />}
    </span>
    {amount > 0 && <span className="dt-seat-value">{amount}</span>}
    {returned > 0 && <span className="dt-seat-return">+{returned.toLocaleString('en-IN')}</span>}
    <span className="dt-seat-name">{name}</span>
  </div>;
}

export function OutcomeMark({ side }: { side: Side }) {
  return <span className={`dt-mark dt-mark-${side.toLowerCase()}`} aria-label={side}>{side === 'Tie' ? 'Tie' : side[0]}</span>;
}

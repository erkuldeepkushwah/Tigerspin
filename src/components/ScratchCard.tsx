import { useEffect, useRef, useState, type PointerEvent } from 'react';
import { SCRATCH_PRICE, SCRATCH_MAX_CARDS, type ScratchTicket } from '../game/engine';
import './scratchCard.css';

const art = '/assets/PNG/reward-icons/scratch-card-5.webp';
const W = 840, H = 252;
const columns = 14, rows = 5;

type Props = { wallet:number; ticket?:ScratchTicket; onBuy:(quantity:number)=>void; onReveal:(id:string)=>void; onNext:()=>void };

export function ScratchCard({ wallet, ticket, onBuy, onReveal, onNext }:Props) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const scratched = useRef(new Set<number>());
  const last = useRef<{x:number;y:number}|null>(null);
  const completed = useRef(false);
  const [ready,setReady] = useState(false);
  const [quantity,setQuantity] = useState(1);
  const pending = !!ticket && !ticket.revealed;
  const hasNext = !!ticket?.remaining?.length;
  const activeBatch = pending || hasNext;
  const count = activeBatch ? ticket?.batchSize ?? 1 : quantity;

  useEffect(()=>{
    scratched.current.clear(); last.current=null; completed.current=false;
    setReady(false);
    if (!pending) return;
    const ctx=canvas.current?.getContext('2d');
    if(!ctx)return;
    const image=new Image();
    let alive=true;
    image.onload=()=>{
      if(!alive)return;
      ctx.globalCompositeOperation='source-over';
      ctx.clearRect(0,0,W,H);
      ctx.drawImage(image,image.width*.081,image.height*.451,image.width*.837,image.height*.429,0,0,W,H);
      setReady(true);
    };
    image.src=art;
    return ()=>{alive=false;};
  },[ticket?.id,pending]);

  const reveal=()=>{
    if(!ticket||!pending||completed.current)return;
    completed.current=true;
    onReveal(ticket.id);
  };
  const scratch=(event:PointerEvent<HTMLCanvasElement>)=>{
    if(!ready||!pending||completed.current)return;
    const rect=event.currentTarget.getBoundingClientRect();
    const x=Math.max(0,Math.min(W-1,(event.clientX-rect.left)*W/rect.width));
    const y=Math.max(0,Math.min(H-1,(event.clientY-rect.top)*H/rect.height));
    const ctx=event.currentTarget.getContext('2d'); if(!ctx)return;
    const start=last.current||{x,y};
    const distance=Math.hypot(x-start.x,y-start.y);
    const steps=Math.max(1,Math.ceil(distance/18));
    ctx.globalCompositeOperation='destination-out';
    ctx.lineCap='round'; ctx.lineJoin='round'; ctx.lineWidth=84;
    ctx.beginPath();ctx.moveTo(start.x,start.y);ctx.lineTo(x,y);ctx.stroke();
    ctx.beginPath();ctx.arc(x,y,42,0,Math.PI*2);ctx.fill();
    for(let i=0;i<=steps;i++){
      const cx=start.x+(x-start.x)*i/steps,cy=start.y+(y-start.y)*i/steps;
      for(let row=0;row<rows;row++)for(let col=0;col<columns;col++){
        if(Math.hypot((col+.5)*W/columns-cx,(row+.5)*H/rows-cy)<49)scratched.current.add(row*columns+col);
      }
    }
    last.current={x,y};
    const percent=Math.round(scratched.current.size/(columns*rows)*100);
    if(percent>=40)reveal();
  };

  const price=SCRATCH_PRICE*quantity;
  return <section className="sc-panel">
    <header className="sc-wallet"><span>Virtual wallet</span><strong>₹{wallet.toLocaleString('en-IN',{minimumFractionDigits:2,maximumFractionDigits:2})}</strong></header>
    <div className="sc-controls">
      <span className="sc-cards-label">Cards</span>
      <div className="sc-stepper" aria-label="Number of cards">
        <button type="button" aria-label="Decrease cards" disabled={activeBatch||quantity<=1} onClick={()=>setQuantity(n=>Math.max(1,n-1))}>−</button>
        <strong aria-live="polite">{count}</strong>
        <button type="button" aria-label="Increase cards" disabled={activeBatch||quantity>=SCRATCH_MAX_CARDS} onClick={()=>setQuantity(n=>Math.min(SCRATCH_MAX_CARDS,n+1))}>+</button>
      </div>
      <span className="sc-up-to">Up to 5</span>
      <span className="sc-cap">Return cap: <b>125%</b></span>
    </div>
    {activeBatch&&count>1&&<div className="sc-position" aria-live="polite">Card {ticket?.position??1} of {count}</div>}
    <div className="sc-card">
      <img src={art} alt="Lucky ₹5 scratch card" draggable={false}/>
      {ticket&&<div className="sc-window">
        {(ticket.revealed||ready)&&<div className={'sc-prize'+(ticket.prize===0?' sc-blank':'')} aria-hidden={!ticket.revealed}>
          <small>{ticket.prize===0?'NO REWARD':'YOU WON'}</small><strong>{ticket.prize===0?'BLANK':'₹'+ticket.prize}</strong>
        </div>}
        {pending&&<canvas ref={canvas} width={W} height={H} aria-label="Scratch foil" onPointerDown={e=>{e.currentTarget.setPointerCapture(e.pointerId);last.current=null;scratch(e);}} onPointerMove={e=>{if(e.currentTarget.hasPointerCapture(e.pointerId))scratch(e);}} onPointerUp={()=>{last.current=null;}} onPointerCancel={()=>{last.current=null;}}/>}
      </div>}
    </div>
    {pending?<button type="button" className="sc-button" onClick={reveal}>Reveal reward</button>:hasNext?
      <button type="button" className="sc-button" onClick={onNext}>Next card</button>:
      <button type="button" className="sc-button" disabled={wallet<price} onClick={()=>onBuy(quantity)}>{ticket?'New cards':'Buy & scratch'} · ₹{price}</button>}
    <p className="sc-caption"><span>Win <b>₹1</b> or blank · After cap: blank</span></p>
    {ticket?.revealed&&<p className="sc-win" role="status">{ticket.prize===0?'No reward this time.': '₹'+ticket.credited.toLocaleString('en-IN')+' added to wallet'+(ticket.credited<ticket.prize?' (wallet limit reached).':'!')}</p>}
    {!activeBatch&&wallet<price&&<p role="status">Insufficient wallet balance.</p>}
    <span className="sc-compact-note">New cards: equal chance of ₹1 or blank. Cap is a maximum, not a guaranteed return.</span>
  </section>;
}

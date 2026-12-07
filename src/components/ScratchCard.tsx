import { useEffect, useRef, useState, type PointerEvent } from 'react';
import { SCRATCH_PRICE, walletScratchPrizes, type ScratchTicket } from '../game/engine';
import './scratchCard.css';

const art = '/assets/PNG/reward-icons/scratch-card-5.webp';
const W = 840, H = 252;
const columns = 14, rows = 5;

type Props = { wallet:number; ticket?:ScratchTicket; onBuy:()=>void; onReveal:(id:string)=>void };

export function ScratchCard({ wallet, ticket, onBuy, onReveal }:Props) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const scratched = useRef(new Set<number>());
  const last = useRef<{x:number;y:number}|null>(null);
  const completed = useRef(false);
  const [ready,setReady] = useState(false);
  const [progress,setProgress] = useState(0);
  const pending = !!ticket && !ticket.revealed;

  useEffect(()=>{
    scratched.current.clear(); last.current=null; completed.current=false;
    setProgress(0); setReady(false);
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
    setProgress(percent);
    if(percent>=40)reveal();
  };

  return <section className="sc-panel">
    <header className="sc-wallet"><span>Virtual wallet</span><strong>₹{wallet.toLocaleString('en-IN',{minimumFractionDigits:2,maximumFractionDigits:2})}</strong></header>
    <div className="sc-card">
      <img src={art} alt="Lucky ₹5 scratch card" draggable={false}/>
      {ticket&&<div className="sc-window">
        {(ticket.revealed||ready)&&<div className="sc-prize" aria-hidden={!ticket.revealed}><small>YOU WON</small><strong>₹{ticket.prize}</strong></div>}
        {pending&&<canvas ref={canvas} width={W} height={H} aria-label="Scratch foil" onPointerDown={e=>{e.currentTarget.setPointerCapture(e.pointerId);last.current=null;scratch(e);}} onPointerMove={e=>{if(e.currentTarget.hasPointerCapture(e.pointerId))scratch(e);}} onPointerUp={()=>{last.current=null;}} onPointerCancel={()=>{last.current=null;}}/>}
      </div>}
    </div>
    {pending?<><p>Scratch the silver area to reveal your reward.</p><progress aria-label="Scratch progress" value={progress} max={100}/><button type="button" className="sc-button sc-secondary" onClick={reveal}>Reveal reward</button></>:<>
      {ticket?.revealed&&<p className="sc-win" role="status">₹{ticket.credited.toLocaleString('en-IN')} added to wallet{ticket.credited<ticket.prize?' (wallet limit reached).':'!'}</p>}
      <button type="button" className="sc-button" disabled={wallet<SCRATCH_PRICE} onClick={onBuy}>{ticket?'New Card':'Buy Scratch Card'} · ₹5</button>
      {wallet<SCRATCH_PRICE&&<p>Insufficient wallet balance.</p>}
    </>}
    <details><summary>Reward rules</summary><p>Each card costs ₹5 from your virtual game wallet. Each prize has an equal chance: {walletScratchPrizes.map(n=>'₹'+n).join(', ')}. Rewards are credited once, up to the game wallet limit.</p></details>
  </section>;
}

import {useEffect, useReducer, useRef, useState} from 'react';
import {Art, MarkerIcon} from './DragonTiger';
import {loadPersistedState} from '../game/engine';
import {useTableAudio} from './useTableAudio';
import type {CSSProperties} from 'react';
import './cricket.css';

const teams = ['MI','DC','LSG','RR','SRH','PBKS','KKR','CSK'];
const odds = [40,30,25,20,15,10,5,2];
const track = [5,6,7,0,7,6,5,3,7,4,6,2,5,6,7,1,7,6,5,3,7,4,6,2];
const cells = [
  ...Array.from({length:7}, (_,i)=>[i,0]),
  ...Array.from({length:6}, (_,i)=>[6,i+1]),
  ...Array.from({length:6}, (_,i)=>[5-i,6]),
  ...Array.from({length:5}, (_,i)=>[0,5-i])
];
const empty = () => teams.map(()=>0);
type Throw = {seat:number, team:number, value:number};
const roster = (round:number) => Array.from({length:12},(_,i)=>1+(i+2*Math.floor((round-1)/4))%12);
type Round = {phase:'choose'|'spin'|'result', round:number, balance:number, bets:number[], previous:number[], slot:number, credit:number, history:number[], throws:Throw[], markers:number[][]};
type Action = {type:'throw',round:number,throw:Throw}|{type:'bet', team:number, chip:number}|{type:'repeat'|'spin'|'next'}|{type:'finish', slot:number};
function play(s:Round,a:Action):Round {
  if(a.type==='throw') return s.phase==='choose' && s.round===a.round ? {...s,throws:[...s.throws,a.throw]} : s;
  if(a.type==='finish' && s.phase==='spin'){
    const team=track[a.slot], credit=s.bets[team]*odds[team];
    return {...s,phase:'result',slot:a.slot,history:[...s.history,team].slice(-6),credit,balance:s.balance+credit};
  }
  if(a.type==='next' && s.phase==='result') return {...s,round:s.round+1,phase:'choose',previous:s.bets,bets:empty(),throws:[],markers:teams.map(()=>[]),credit:0};
  if(s.phase!=='choose') return s;
  if(a.type==='spin') return {...s,phase:'spin'};
  if(a.type!=='bet' && a.type!=='repeat') return s;
  const add=a.type==='repeat'?s.previous:teams.map((_,i)=>i===a.team?a.chip:0);
  const cost=add.reduce((sum,n)=>sum+n,0);
  if(cost>s.balance || !cost) return s;
  return {...s,balance:s.balance-cost,markers:s.markers.map((pile,i)=>add[i]?[...pile,a.type==='bet'?a.chip:0].slice(-4):pile),bets:s.bets.map((v,i)=>v+add[i])};
}

export default function Cricket({onLobby,onBonus,lowerMusic}:{lowerMusic:(lower:boolean)=>void,onLobby:()=>void,onBonus:()=>void}){
  const [s,dispatch]=useReducer(play,null,():Round=>({phase:'choose',round:1,balance:loadPersistedState().balance,bets:empty(),previous:empty(),slot:0,credit:0,history:[],throws:[],markers:teams.map(()=>[])}));
  const [chip,setChip]=useState(1), [seconds,setSeconds]=useState(10);
  const lightRef=useRef<HTMLElement|null>(null);
  const {playChipThrow,playEffect}=useTableAudio(lowerMusic);
  const audio=useRef({playChipThrow,playEffect});
  useEffect(()=>{audio.current={playChipThrow,playEffect};},[playChipThrow,playEffect]);
  useEffect(()=>{
    if(s.phase!=='choose') return;
    let count=0;
    const timer=setInterval(()=>{
      const seat=count++%12;
      dispatch({type:'throw',round:s.round,throw:{seat,team:Math.floor(Math.random()*teams.length),value:[1,5,10,20][Math.floor(Math.random()*4)]}});
      audio.current.playChipThrow(true);
    },350);
    return ()=>clearInterval(timer);
  },[s.phase,s.round]);
  useEffect(()=>{
    if(s.phase==='result' && (s.credit>0 || s.throws.some(t=>t.team===track[s.slot]))) audio.current.playEffect('single-coin');
  },[s.phase,s.round,s.slot,s.credit,s.throws]);
  useEffect(()=>{
    if(s.phase==='spin') setPanel(current=>current==='Players'||current.startsWith('Player ')?'':current);
  },[s.phase]);
  const [chipMotion,setChipMotion]=useState(true);
  const [panel,setPanel]=useState(''), [message,setMessage]=useState('');
  useEffect(()=>{
    if(s.phase==='choose'){
      const end=Date.now()+10000;
      setSeconds(10);
      let previous=10;
      const timer=window.setInterval(()=>{
        const left=Math.max(0,Math.ceil((end-Date.now())/1000));
        if(left!==previous){previous=left;setSeconds(left);}
        if(!left) dispatch({type:'spin'});
      },250);
      return ()=>clearInterval(timer);
    }
    if(s.phase==='result'){
      const timer=setTimeout(()=>dispatch({type:'next'}),3500);
      return ()=>clearTimeout(timer);
    }
    const target=Math.floor(Math.random()*24), steps=96+(target-s.slot+24)%24;
    const winnerImage=new Image();
    winnerImage.decoding='async';
    winnerImage.src=`/assets/cricket-win/${teams[track[target]]}.webp`;
    if(typeof winnerImage.decode==='function') void winnerImage.decode().catch(()=>{});
    const start=performance.now();
    let frame=0, lastPaint=0;
    function tick(now:number){
      const t=Math.min(1,(now-start)/6500);
      if(now-lastPaint>=40 || t>=1){
        const index=(s.slot+Math.floor(steps*(1-(1-t)**2)))%24;
        const [x,y]=cells[index];
        if(lightRef.current){
          lightRef.current.style.left=(7.75+x*12.44)+'%';
          lightRef.current.style.top=(2.55+y*9.40)+'%';
        }
        lastPaint=now;
      }
      if(t<1) frame=requestAnimationFrame(tick);
      else dispatch({type:'finish',slot:target});
    }
    frame=requestAnimationFrame(tick);
    return ()=>cancelAnimationFrame(frame);
  },[s.phase,s.slot,s.round]);
  const players=roster(s.round);
  const winnings=players.map((_,seat)=>s.throws.reduce((sum,t)=>sum+(t.seat===seat && t.team===track[s.slot]?t.value*odds[t.team]:0),0));
  const gain=(seat:number)=>s.phase==='result' && winnings[seat]>0 ? <em className="cr-gain">+₹{winnings[seat]}</em> : null;
  return <main className="cr-screen"><section className="cr-table" data-motion={chipMotion}>
    <header><button onClick={onLobby} aria-label="Lobby"><Art name="menu"/></button><strong>Cricket</strong><button onClick={onBonus}>🎁 Bonus</button></header>
    <div className="cr-space"><div className="cr-board">
      <div className="cr-period">Period <b>{String(s.round).padStart(6,'0')}</b></div>
      {s.phase!=='spin' && <div className="cr-seats">{players.slice(0,6).map((n,i)=><button key={n} className={'cr-seat '+(i%2?'right':'left')} style={{top:(4+Math.floor(i/2)*18)+'%'}} onClick={()=>setPanel('Player '+n)}><Art name={'avatar-'+((n-1)%6+1)}/><small>Player {n}</small>{gain(i)}</button>)}</div>}
      <img src="/arcade-art/cricket.webp" alt="Cricket stadium with 24 team tiles" width={1162} height={1536} loading="eager" fetchPriority="high" decoding="async"/>
      {s.phase!=='choose' && <i ref={lightRef} className="cr-light"/>}
      <b className="cr-clock">{s.phase==='choose'?seconds:s.phase==='spin'?'●':teams[track[s.slot]]}</b>

    <output>{s.phase==='choose'?'Bet Time …':s.phase==='spin'?'Spinning…':teams[track[s.slot]]+' wins ×'+odds[track[s.slot]]+(s.credit?'  +₹'+s.credit:'')}</output>
      <div className="cr-history" aria-label="Recent winners">{s.history.map((team,i)=><b key={i} title={teams[team]}>{teams[team]}</b>)}</div>
      {teams.map((team,i)=><button className="cr-bet" key={team} aria-label={team+' ×'+odds[i]+', selected '+s.bets[i]} disabled={s.phase!=='choose'||chip>s.balance} style={{left:(1+i%4*25)+'%',top:(71.2+Math.floor(i/4)*14.4)+'%'}} onClick={()=>{playChipThrow();dispatch({type:'bet',team:i,chip});}}>{s.bets[i]>0&&<><b>{s.bets[i]}</b><span className="cr-pile">{s.markers[i].map((value,j)=><i key={s.round+'-'+(s.bets[i]-s.markers[i].slice(j+1).reduce((a,b)=>a+b,0))+'-'+j} style={{left:(16+j*12)+'%',top:(36+(j%2)*10)+'%'}}>{value?<MarkerIcon value={value}/>:<strong>↻</strong>}</i>)}</span></>}</button>)}
      <div className="cr-table-throws" aria-hidden="true">{s.throws.map((t,i)=>{
        const tx=7+(t.team%4)*25+(i%4)*2, ty=76+Math.floor(t.team/4)*14+(i%3);
        const sx=t.seat<6?(t.seat%2?91:9):78, sy=t.seat<6?10+Math.floor(t.seat/2)*18:103;
        return <i key={s.round+'-'+i} style={{left:tx+'%',top:ty+'%','--flight-x':(sx-tx)+'cqw','--flight-y':((sy-ty)*1536/1162)+'cqw'} as CSSProperties}><MarkerIcon value={t.value}/></i>;
      })}</div>
    </div></div>

    <footer><button aria-label="Round details" onClick={()=>setPanel('Round details')}><Art name="jackpot"/></button><button aria-label="Chat" onClick={()=>setPanel('Chat')}><Art name="chat"/></button><b>₹{s.balance.toLocaleString('en-IN')}</b><button aria-label="Players" disabled={s.phase==='spin'} onClick={()=>setPanel('Players')}><Art name="players"/></button><button aria-label="Settings" onClick={()=>setPanel('Settings')}>⚙</button></footer>
    <nav>{[1,5,10,20].map(n=><button key={n} aria-label={'Chip '+n} aria-pressed={chip===n} onClick={()=>setChip(n)}><MarkerIcon value={n}/></button>)}<button aria-label="Rebet" disabled={s.phase!=='choose'||!s.previous.some(Boolean)||s.previous.reduce((a,b)=>a+b,0)>s.balance} onClick={()=>{playChipThrow();dispatch({type:'repeat'});}}><Art name="rebet"/></button></nav>
    {panel&&<section className="cr-modal" role="dialog" aria-label={panel}><button onClick={()=>setPanel('')} aria-label="Close">×</button><h2>{panel}</h2>{panel==='Settings'?<label><input type="checkbox" checked={chipMotion} onChange={e=>setChipMotion(e.target.checked)}/> Chip animation</label>:panel==='Players'?players.map((n,i)=><p key={n}>Player {n} {gain(i)}</p>):panel==='Chat'?<><p>{message}</p>{['Hello!','Good luck!','Well played!'].map(m=><button key={m} onClick={()=>setMessage(m)}>{m}</button>)}</>:panel==='Round details'?<p>Round {s.round} · Virtual chips placed {s.bets.reduce((a,b)=>a+b,0)}</p>:<Art name={'avatar-'+((Number(panel.split(' ')[1])-1)%6+1)}/>}</section>}
    {s.phase==='result' && (
      <div className="cr-win-overlay" role="status" aria-live="polite">
        <img src={`/assets/cricket-win/${teams[track[s.slot]]}.webp`} alt={`${teams[track[s.slot]]} wins ×${odds[track[s.slot]]}`} decoding="async"/>
      </div>
    )}
  </section>
  </main>;
}

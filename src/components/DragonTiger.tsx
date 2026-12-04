import {useEffect,useState} from 'react';
type Side='Dragon'|'Tiger'|'Tie';
const sideIcon = {
 Dragon: '/assets/dragon-tiger/dragon.svg',
 Tiger: '/assets/dragon-tiger/tiger.svg',
} as const;
type Card={rank:number;suit:string};
function deal():[Card,Card] {
 const deck=Array.from({length:52},(_,i)=>({rank:i%13+1,suit:['♠','♥','♦','♣'][Math.floor(i/13)]}));
 const pick=(n:number)=>{const a=new Uint32Array(1);const limit=2**32-(2**32%n);do{crypto.getRandomValues(a)}while(a[0]>=limit);return a[0]%n;};
 return [deck.splice(pick(52),1)[0],deck[pick(51)]];
}
export default function DragonTiger({onLobby,musicEnabled,onToggleMusic}:{onLobby:()=>void;musicEnabled:boolean;onToggleMusic:()=>void}){
 const [seconds,setSeconds]=useState(15);
 const [cards,setCards]=useState<[Card,Card]|null>(null);
 const [choice,setChoice]=useState<Side|null>(null);
 const [history,setHistory]=useState<Side[]>([]);
 const [score,setScore]=useState(0);
 const [round,setRound]=useState(1);
 const [phase,setPhase]=useState<'choose'|'deal'|'reveal'|'result'>('choose');
 const winner:Side|null=cards?(cards[0].rank===cards[1].rank?'Tie':cards[0].rank>cards[1].rank?'Dragon':'Tiger'):null;
 useEffect(()=>{
 const id=window.setTimeout(()=>{
 if(phase==='choose'&&seconds>1){setSeconds(seconds-1);return;}
 if(phase==='choose'){setCards(deal());setPhase('deal');return;}
 if(phase==='deal'){setPhase('reveal');return;}
 if(phase==='reveal'){if(winner){setHistory(h=>[winner,...h].slice(0,20));if(choice===winner)setScore(s=>s+1);}setPhase('result');return;}
 setRound(r=>r+1);setCards(null);setChoice(null);setSeconds(15);setPhase('choose');
 },phase==='choose'?1000:phase==='deal'?3000:phase==='reveal'?2000:5000);
 return ()=>window.clearTimeout(id);
 },[phase,seconds,winner,choice]);
 const button={padding:'12px',border:'1px solid #d8a847',borderRadius:12,background:'#41251b',color:'#fff4c5',cursor:'pointer'};
 return <main style={{minHeight:'100dvh',background:'radial-gradient(ellipse at top,#682222,#140c13 75%)',color:'#fff4c5',padding:16,fontFamily:'system-ui'}}>
 <style>{'@keyframes dtFlip{from{transform:rotateY(90deg)}to{transform:rotateY(0)}} @media(prefers-reduced-motion:reduce){.dt-card{animation:none!important}}'}</style>
 <section style={{maxWidth:620,margin:'auto',display:'grid',gap:20}}>
 <header style={{display:'flex',justifyContent:'space-between',gap:8}}><button style={button} onClick={onLobby}>← Lobby</button><button style={button} onClick={onToggleMusic}>Music {musicEnabled?'ON':'OFF'}</button></header>
 <h1 style={{textAlign:'center',fontSize:'clamp(28px,7vw,48px)',color:'#ffd477',margin:0}}>DRAGON TIGER</h1>
 <p style={{textAlign:'center',margin:0}}>Free practice • No money or cash prizes</p>
 <div style={{display:'flex',justifyContent:'space-between'}}>Round {round}<span>Correct predictions: {score}</span></div>
 <div aria-live="polite" style={{textAlign:'center',fontSize:24}}>{phase==='choose'?'Choose a side · '+seconds+'s':phase==='deal'?'Dealing cards…':phase==='reveal'?'Revealing cards…':winner+' wins!'}</div>
 <div style={{display:'grid',gridTemplateColumns:'1fr 1fr',gap:12}}>
 {(['Dragon','Tiger'] as const).map((side,i)=><section key={side} style={{textAlign:'center',padding:16,border:'2px solid '+(phase==='result'&&winner===side?'#fff2a0':'#a87835'),borderRadius:20,background:i?'#503016':'#651c28'}}>
 <img src={sideIcon[side]} alt="" width={96} height={96} draggable={false} style={{display:'block',width:'clamp(68px,22vw,96px)',height:'auto',maxWidth:'100%',margin:'0 auto'}} /><h2>{side}</h2>
 <div key={phase==='reveal'||phase==='result'?'face':'back'} className="dt-card" style={{width:80,height:112,margin:'auto',display:'grid',placeItems:'center',borderRadius:10,background:cards&&phase!=='deal'?'#fff':'repeating-linear-gradient(45deg,#8a2020,#8a2020 8px,#d4a343 9px,#d4a343 10px)',color:cards&&['♥','♦'].includes(cards[i].suit)?'#bd1728':'#111',fontSize:30,fontWeight:700,animation:'dtFlip .45s ease'}}>
 {cards&&phase!=='deal'?(['A','2','3','4','5','6','7','8','9','10','J','Q','K'][cards[i].rank-1]+' '+cards[i].suit):'◆'}</div></section>)}
 </div>
 <div style={{display:'grid',gridTemplateColumns:'repeat(3,1fr)',gap:8}}>{(['Dragon','Tie','Tiger'] as const).map(side=><button key={side} disabled={phase!=='choose'} aria-pressed={choice===side} onClick={()=>setChoice(side)} style={{...button,background:choice===side?'#a56c20':'#41251b',opacity:phase==='choose'?1:.7,display:'grid',justifyItems:'center',alignContent:'center',gap:4,minHeight:66}}>{side!=='Tie'&&<img src={sideIcon[side]} alt="" width={30} height={30} draggable={false} />}{side}</button>)}</div>
 <p aria-live="polite" style={{textAlign:'center'}}>{phase==='result'?(choice?choice===winner?'Correct prediction!':'Try another round.':'No prediction this round.'):choice?'Selected: '+choice:'Pick Dragon, Tiger or Tie.'}</p>
 <section><h3>Last 20 rounds</h3><div style={{display:'flex',flexWrap:'wrap',gap:6}}>{history.map((side,i)=><span key={i} title={side} style={{...button,padding:8}}>{side==='Dragon'?'D':side==='Tiger'?'T':'='}</span>)}</div></section>
 <details><summary>Game rules</summary><p>Two different cards are drawn uniformly from a fresh 52-card deck each round. Ace is low, King is high. Higher rank wins; equal ranks tie. Suits do not matter. Predictions are free and award one score point when correct.</p></details>
 </section></main>;
}

import {useEffect,useState} from 'react';
import type {CSSProperties} from 'react';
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
 <style>{`
@keyframes dtFlip{from{transform:rotateY(90deg)}to{transform:rotateY(0)}}
.dt-panel{position:relative;isolation:isolate;overflow:hidden;transition:border-color .4s,box-shadow .4s}
.dt-panel-dragon{--dt-aura:#55d9ff;--dt-glow:#1778fc}
.dt-panel-tiger{--dt-aura:#ffca55;--dt-glow:#ff7425}
.dt-actor{position:relative;display:grid;place-items:center;width:clamp(68px,22vw,96px);height:clamp(68px,22vw,96px);margin:0 auto;isolation:isolate}
.dt-actor::before{content:'';position:absolute;inset:-12%;border-radius:50%;background:radial-gradient(circle,var(--dt-aura),transparent 65%);opacity:.22;animation:dtAura 3s ease-in-out infinite;z-index:-1}
.dt-actor img{display:block;width:100%;height:auto;transform-origin:50% 65%;animation:dtBreathe 3.2s ease-in-out infinite;filter:drop-shadow(0 3px 5px #0009)}
.dt-panel-tiger .dt-actor img{animation-delay:-1.4s}
.dt-panel[data-phase="deal"] .dt-actor img{animation:dtReady 1s ease-in-out infinite}
.dt-panel[data-phase="reveal"] .dt-actor img{animation:dtReady .65s ease-in-out infinite}
.dt-panel[data-winner="true"]{border-color:var(--dt-aura)!important;animation:dtPanelGlow 1.1s ease-in-out infinite}
.dt-panel[data-winner="true"] .dt-actor::before{opacity:.7;animation:dtAura .9s ease-in-out infinite}
.dt-panel[data-winner="true"] .dt-actor img{animation:dtRoar 1.6s ease-in-out 3;filter:drop-shadow(0 0 9px var(--dt-aura)) drop-shadow(0 0 18px var(--dt-glow))}
.dt-panel[data-loser="true"] .dt-actor img{animation:none;opacity:.7;transform:scale(.94);filter:saturate(.65)}
.dt-energy{position:absolute;inset:0;pointer-events:none;z-index:-1;overflow:visible}
.dt-energy i{position:absolute;left:50%;top:50%;width:5px;height:5px;background:var(--dt-aura);box-shadow:0 0 8px var(--dt-aura);border-radius:50%;opacity:0;animation:dtSpark 1.2s ease-out infinite}
.dt-panel-dragon .dt-energy i{border-radius:0;clip-path:polygon(45% 0,100% 42%,58% 100%,0 56%);width:7px;height:7px}
.dt-panel-tiger .dt-energy i{width:4px;height:9px;border-radius:70% 30% 50% 50%;background:linear-gradient(#fff4bd,#ff9a25)}
.dt-panel[data-winner="true"] .dt-energy{z-index:1}
.dt-victory{position:absolute;top:4px;left:50%;transform:translateX(-50%);font-size:10px;font-weight:900;letter-spacing:.18em;color:var(--dt-aura);white-space:nowrap;text-shadow:0 1px 5px #000;animation:dtVictory .4s ease-out both;pointer-events:none}
.dt-pick img{transition:transform .25s,filter .25s}
.dt-pick[aria-pressed="true"] img{transform:scale(1.12);filter:drop-shadow(0 0 5px #ffe7a0)}
@keyframes dtBreathe{0%,100%{transform:translateY(0) scale(1) rotate(-1deg)}50%{transform:translateY(-3px) scale(1.045) rotate(1deg)}}
@keyframes dtAura{0%,100%{transform:scale(.92);opacity:.22}50%{transform:scale(1.18);opacity:.55}}
@keyframes dtReady{0%,100%{transform:translateY(0) scale(1)}50%{transform:translateY(-4px) scale(1.07)}}
@keyframes dtRoar{0%,100%{transform:scale(1)}12%{transform:translateY(2px) scale(.94) rotate(-3deg)}30%{transform:translateY(-7px) scale(1.18) rotate(2deg)}45%{transform:translateY(-4px) scale(1.1) rotate(-2deg)}65%{transform:translateY(-2px) scale(1.06)}}
@keyframes dtSpark{0%{transform:rotate(var(--dt-angle)) translateX(8px) scale(.5);opacity:0}20%{opacity:1}100%{transform:rotate(var(--dt-angle)) translateX(var(--dt-distance)) scale(.2);opacity:0}}
@keyframes dtPanelGlow{0%,100%{box-shadow:inset 0 0 12px var(--dt-glow),0 0 5px var(--dt-glow)}50%{box-shadow:inset 0 0 28px var(--dt-glow),0 0 18px var(--dt-glow)}}
@keyframes dtVictory{from{opacity:0;transform:translate(-50%,5px) scale(.85)}to{opacity:1;transform:translate(-50%,0) scale(1)}}
@media(prefers-reduced-motion:reduce){.dt-card,.dt-panel,.dt-actor img,.dt-actor::before,.dt-energy i,.dt-victory{animation:none!important}.dt-energy{display:none}.dt-panel,.dt-pick img{transition:none}}
`}</style>
 <section style={{maxWidth:620,margin:'auto',display:'grid',gap:20}}>
 <header style={{display:'flex',justifyContent:'space-between',gap:8}}><button style={button} onClick={onLobby}>← Lobby</button><button style={button} onClick={onToggleMusic}>Music {musicEnabled?'ON':'OFF'}</button></header>
 <h1 style={{textAlign:'center',fontSize:'clamp(28px,7vw,48px)',color:'#ffd477',margin:0}}>DRAGON TIGER</h1>
 <p style={{textAlign:'center',margin:0}}>Free practice • No money or cash prizes</p>
 <div style={{display:'flex',justifyContent:'space-between'}}>Round {round}<span>Correct predictions: {score}</span></div>
 <div aria-live="polite" style={{textAlign:'center',fontSize:24}}>{phase==='choose'?'Choose a side · '+seconds+'s':phase==='deal'?'Dealing cards…':phase==='reveal'?'Revealing cards…':winner+' wins!'}</div>
 <div style={{display:'grid',gridTemplateColumns:'1fr 1fr',gap:12}}>
 {(['Dragon','Tiger'] as const).map((side,i)=><section key={side} className={'dt-panel dt-panel-'+side.toLowerCase()} data-phase={phase} data-winner={phase==='result'&&winner===side} data-loser={phase==='result'&&winner!==side&&winner!=='Tie'} style={{textAlign:'center',padding:16,border:'2px solid '+(phase==='result'&&winner===side?'#fff2a0':'#a87835'),borderRadius:20,background:i?'#503016':'#651c28'}}>
 {phase==='result'&&winner===side&&<span className="dt-victory" aria-hidden="true">VICTORY</span>}
 <div className="dt-actor"><img src={sideIcon[side]} alt="" width={96} height={96} draggable={false} />
 {phase==='result'&&winner===side&&<div className="dt-energy" aria-hidden="true">{Array.from({length:14},(_,j)=><i key={j} style={{'--dt-angle':(j*360/14)+'deg','--dt-distance':(36+(j%4)*8)+'px',animationDelay:(j%7)*.13+'s'} as CSSProperties}/>)}</div>}</div><h2>{side}</h2>
 <div key={phase==='reveal'||phase==='result'?'face':'back'} className="dt-card" style={{width:80,height:112,margin:'auto',display:'grid',placeItems:'center',borderRadius:10,background:cards&&phase!=='deal'?'#fff':'repeating-linear-gradient(45deg,#8a2020,#8a2020 8px,#d4a343 9px,#d4a343 10px)',color:cards&&['♥','♦'].includes(cards[i].suit)?'#bd1728':'#111',fontSize:30,fontWeight:700,animation:'dtFlip .45s ease'}}>
 {cards&&phase!=='deal'?(['A','2','3','4','5','6','7','8','9','10','J','Q','K'][cards[i].rank-1]+' '+cards[i].suit):'◆'}</div></section>)}
 </div>
 <div style={{display:'grid',gridTemplateColumns:'repeat(3,1fr)',gap:8}}>{(['Dragon','Tie','Tiger'] as const).map(side=><button key={side} className="dt-pick" disabled={phase!=='choose'} aria-pressed={choice===side} onClick={()=>setChoice(side)} style={{...button,background:choice===side?'#a56c20':'#41251b',opacity:phase==='choose'?1:.7,display:'grid',justifyItems:'center',alignContent:'center',gap:4,minHeight:66}}>{side!=='Tie'&&<img src={sideIcon[side]} alt="" width={30} height={30} draggable={false} />}{side}</button>)}</div>
 <p aria-live="polite" style={{textAlign:'center'}}>{phase==='result'?(choice?choice===winner?'Correct prediction!':'Try another round.':'No prediction this round.'):choice?'Selected: '+choice:'Pick Dragon, Tiger or Tie.'}</p>
 <section><h3>Last 20 rounds</h3><div style={{display:'flex',flexWrap:'wrap',gap:6}}>{history.map((side,i)=><span key={i} title={side} style={{...button,padding:8}}>{side==='Dragon'?'D':side==='Tiger'?'T':'='}</span>)}</div></section>
 <details><summary>Game rules</summary><p>Two different cards are drawn uniformly from a fresh 52-card deck each round. Ace is low, King is high. Higher rank wins; equal ranks tie. Suits do not matter. Predictions are free and award one score point when correct.</p></details>
 </section></main>;
}

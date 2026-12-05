import {useEffect,useLayoutEffect,useRef,useState} from 'react';
import type {CSSProperties} from 'react';
type Side='Dragon'|'Tiger'|'Tie';
const demoSides=['Tie','Dragon','Tiger'] as const;
const demoValues=[1,5,10,20,50,100,500,2000] as const;
const DEMO_PLAYER_COUNT=12;
const TABLE_AVATAR_COUNT=6;
const tableSides:Side[]=['Tie','Tie','Dragon','Tiger','Dragon','Tiger'];
const demoPlayerSide=(index:number,round:number):Side=>index<TABLE_AVATAR_COUNT?tableSides[index]:demoSides[(index-TABLE_AVATAR_COUNT+round-1)%demoSides.length];
function demoChipSources(board:HTMLElement):DOMRect[]{
 const avatars=Array.from(board.querySelectorAll<HTMLElement>('.dt-profile .dt-svg'),el=>el.getBoundingClientRect());
 const lobby=board.querySelector<HTMLElement>('.dt-bottom [aria-label="Show demo players"]')?.getBoundingClientRect();
 const list=board.querySelector<HTMLElement>('.dt-player-list')?.getBoundingClientRect();
 const visibleRows=new Map<number,DOMRect>();
 if(list)board.querySelectorAll<HTMLElement>('.dt-player-row').forEach(row=>{
   const rect=row.querySelector('img')?.getBoundingClientRect();
   if(rect&&rect.width&&rect.height&&rect.top+rect.height/2>=list.top&&rect.top+rect.height/2<=list.bottom)visibleRows.set(Number(row.dataset.playerId),rect);
 });
 return Array.from({length:DEMO_PLAYER_COUNT},(_,index)=>visibleRows.get(index+1)??(index<TABLE_AVATAR_COUNT?avatars[index]:lobby)??avatars[index%TABLE_AVATAR_COUNT]).filter((rect):rect is DOMRect=>!!rect);
}
type DemoChip={id:string;side:Side;value:number;age:number;sx:number;sy:number;ex:number;ey:number;x:number;y:number;rotation:number};
type DemoState={round:number;tick:number;flying:DemoChip[];landed:Record<Side,DemoChip[]>;totals:Record<Side,number>};
const emptyDemo=(round:number):DemoState=>({round,tick:0,flying:[],landed:{Tie:[],Dragon:[],Tiger:[]},totals:{Tie:0,Dragon:0,Tiger:0}});
// New WebP artwork; keep the existing CSS hooks for layout and chip flight geometry.
const pngAliases:Record<string,string>={"avatar-1":"profile-adheera","avatar-2":"profile-amayara","avatar-3":"profile-pushkar","avatar-4":"profile-yatharth","avatar-5":"profile-neha","avatar-6":"profile-ajmal","dragon-badge":"history-dragon","tiger-badge":"history-tiger","tie-badge":"history-tie","history":"history-chart","card-10-diamonds":"card-10-diamond","card-9-hearts":"card-9-heart"};
const Art=({name,className=''}:{name:string;className?:string})=><img className={'dt-svg '+className} src={'/assets/PNG/'+(pngAliases[name]??name)+'.webp'} alt="" draggable={false} decoding="async"/>;
const badges:Record<Side,string>={Dragon:'dragon-badge',Tiger:'tiger-badge',Tie:'tie-badge'};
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
 const [photoReady,setPhotoReady]=useState(false);
 const [tigerSource,setTigerSource]=useState('/assets/tiger-emerge.webp');
 useEffect(()=>{
 const urls=['/assets/tiger-emerge.webp','/assets/dragon-tiger/tiger-emerge.svg',sideIcon.Tiger];
 const images=urls.map(src=>{const image=new Image();image.src=src;return image;});
 return ()=>{images.forEach(image=>{image.onload=null;image.onerror=null;});};
 },[]);
 useEffect(()=>{const image=new Image();image.src='/assets/dragon-tiger/dragon-emerge.svg';},[]);
 const [seconds,setSeconds]=useState(15);
 const [cards,setCards]=useState<[Card,Card]|null>(null);
 const [choice,setChoice]=useState<Side|null>(null);
 const [history,setHistory]=useState<Side[]>([]);
 const [score,setScore]=useState(0);
 const [marker,setMarker]=useState(1);
 const [previous,setPrevious]=useState<Side|null>(null);
 const [info,setInfo]=useState<'history'|'avatars'|'help'|null>(null);
 const [playerTab,setPlayerTab]=useState<'online'|'winner'>('online');
 const [profits,setProfits]=useState<Record<number,number>>({});
 const [profitBumps,setProfitBumps]=useState<Record<number,number>>({});
 const choose=(side:Side)=>{setChoice(side);setPrevious(side);};
 const toggleInfo=(value:'history'|'avatars'|'help')=>setInfo(old=>old===value?null:value);
 const throwDemoChips=()=>{
   const board=boardRef.current;
   if(!board||phase!=='choose')return;
   const bounds=board.getBoundingClientRect();
   const sources=demoChipSources(board);
   const targets=Object.fromEntries(demoSides.map(side=>[side,board.querySelector('.dt-choice.dt-panel-'+side.toLowerCase())?.getBoundingClientRect()])) as Record<Side,DOMRect|undefined>;
   if(sources.length!==DEMO_PLAYER_COUNT||!bounds.width||!bounds.height||demoSides.some(side=>!targets[side]))return;
   setInfo(null);
   setDemo(old=>{
     const flying=sources.map((source,index)=>{
       const side=demoPlayerSide(index,round),target=targets[side]!;
       const seed=Date.now()+index*17;
       const x=side==='Tie'?(index%2===0?25:70):35+seed%30;
       const y=side==='Tie'?50:38+seed%22;
       const px=(v:number)=>(v-bounds.left)/bounds.width*100;
       const py=(v:number)=>(v-bounds.top)/bounds.height*100;
       return {id:'tap-'+seed+'-'+index,side,value:demoValues[seed%demoValues.length],age:0,sx:px(source.left+source.width/2),sy:py(source.top+source.height/2),ex:px(target.left+target.width*x/100),ey:py(target.top+target.height*y/100),x,y,rotation:seed%70-35} as DemoChip;
     });
     return {...old,flying:[...old.flying,...flying]};
   });
 };
 useEffect(()=>{
   if(!info||info==='avatars'||!window.matchMedia('(max-width: 600px)').matches)return;
   const timer=window.setTimeout(()=>setInfo(null),2200);
   return ()=>window.clearTimeout(timer);
 },[info]);
 const [round,setRound]=useState(1);
 const [players,setPlayers]=useState(()=>Array.from({length:DEMO_PLAYER_COUNT},(_,index)=>({id:index+1,avatar:index%TABLE_AVATAR_COUNT+1})));
 const [arrivingPlayers,setArrivingPlayers]=useState<number[]>([]);
 useEffect(()=>{
   if(round<=1||(round-1)%5!==0)return;
   const cycle=Math.floor((round-1)/5);
   const count=cycle%2===1?2:1;
   const start=(cycle*2)%6;
   const incomingIds=Array.from({length:count},(_,index)=>(start+index)%TABLE_AVATAR_COUNT+1);
   setPlayers(current=>current.map(player=>incomingIds.includes(player.id)?{...player,avatar:player.avatar%TABLE_AVATAR_COUNT+1}:player));
   setArrivingPlayers(incomingIds);
   const timer=window.setTimeout(()=>setArrivingPlayers([]),900);
   return ()=>window.clearTimeout(timer);
 },[round]);
 const [phase,setPhase]=useState<'choose'|'deal'|'reveal'|'victory-intro'|'result'>('choose');
 const boardRef=useRef<HTMLDivElement>(null);
 const [demo,setDemo]=useState<DemoState>(()=>emptyDemo(1));
 useEffect(()=>{setDemo(emptyDemo(round));},[round]);
 // Decorative, deterministic chip choreography. No real players, stakes or payouts.
 useEffect(()=>{
 if(phase!=='choose'&&phase!=='deal')return;
 const board=boardRef.current;
 if(!board)return;
 const measure=()=>{
   const bounds=board.getBoundingClientRect();
   const sources=demoChipSources(board);
   const targets=Object.fromEntries(demoSides.map(side=>[side,board.querySelector('.dt-choice.dt-panel-'+side.toLowerCase())?.getBoundingClientRect()])) as Record<Side,DOMRect|undefined>;
   return {bounds,sources,targets};
 };
 let geometry=measure();
 const observer=new ResizeObserver(()=>{geometry=measure();});
 observer.observe(board);
 board.querySelectorAll('.dt-profile .dt-svg,.dt-choice').forEach(el=>observer.observe(el));
 const mobile=window.matchMedia('(pointer: coarse), (max-width: 600px)').matches;
 const tickMs=mobile?420:180;
 const landingTicks=Math.round((mobile?1680:720)/tickMs);
 const pileLimit=mobile?10:12;
 const id=window.setInterval(()=>{
 if(document.hidden)return;
 if(info==='avatars')geometry=measure(); // Follow visible rows as the list scrolls.
 const {bounds,sources,targets}=geometry;
 if(!bounds.width||!bounds.height)return;
 setDemo(old=>{
 if(old.round!==round)return old;
 if(phase==='deal'&&!old.flying.length)return old;
 const tick=old.tick+1;
 const totals={...old.totals};
 const landed={Tie:[...old.landed.Tie],Dragon:[...old.landed.Dragon],Tiger:[...old.landed.Tiger]};
 const flying:DemoChip[]=[];
 for(const chip of old.flying){
 if(chip.age+1>=landingTicks){
 totals[chip.side]+=chip.value;
 landed[chip.side]=[...landed[chip.side],chip].slice(-pileLimit);
 }else flying.push({...chip,age:chip.age+1});
 }
 if(phase==='choose'&&sources.length===DEMO_PLAYER_COUNT){
 const batch=mobile?6:2;
 for(let j=0;j<batch;j++){
 const sourceIndex=((tick-1)*batch+j)%DEMO_PLAYER_COUNT;
 const side=demoPlayerSide(sourceIndex,round);
 const source=sources[sourceIndex],target=targets[side];
 if(!source||!target)continue;
 const seed=tick*7+sourceIndex*13+j*5;
 const x=side==='Tie'?(sourceIndex%2===0?20+seed%15:65+seed%15):31+seed%39;
 const y=side==='Tie'?44+seed%15:32+seed%27;
 const px=(v:number)=>(v-bounds.left)/bounds.width*100;
 const py=(v:number)=>(v-bounds.top)/bounds.height*100;
 flying.push({id:round+'-'+tick+'-'+sourceIndex+'-'+j,side,value:demoValues[seed%demoValues.length],age:0,sx:px(source.left+source.width/2),sy:py(source.top+source.height/2),ex:px(target.left+target.width*x/100),ey:py(target.top+target.height*y/100),x,y,rotation:seed%70-35});
 }
 }
 return {round,tick,totals,landed,flying};
 });
 },tickMs);
 return ()=>{window.clearInterval(id);observer.disconnect();};
 },[round,phase,photoReady,info,playerTab]);
 const winner:Side|null=cards?(cards[0].rank===cards[1].rank?'Tie':cards[0].rank>cards[1].rank?'Dragon':'Tiger'):null;
 useEffect(()=>{
   if(phase!=='result'||!winner)return;
   const winners=players.filter((_,index)=>demoPlayerSide(index,round)===winner);
   const earned:Record<number,number>={};
   winners.forEach((player,index)=>{earned[player.id]=500+((round*317+index*809)%4500);});
   setProfits(old=>{const next={...old};Object.keys(earned).forEach(id=>{next[Number(id)]=(next[Number(id)]||0)+earned[Number(id)];});return next;});
   setProfitBumps(earned);
   const mobile=window.matchMedia('(pointer: coarse), (max-width: 600px)').matches;
   const timer=window.setTimeout(()=>setProfitBumps({}),mobile?4200:1800);
   return ()=>window.clearTimeout(timer);
 },[phase,winner,round,players]);

 useEffect(()=>{
 const id=window.setTimeout(()=>{
 if(phase==='choose'&&seconds>1){setSeconds(seconds-1);return;}
 if(phase==='choose'){setCards(deal());setPhase('deal');return;}
 if(phase==='deal'){setPhase('reveal');return;}
 if(phase==='reveal'){if(winner){setHistory(h=>[winner,...h].slice(0,20));if(choice===winner)setScore(s=>s+1);}setPhase(winner==='Dragon'||winner==='Tiger'?'victory-intro':'result');return;}
 if(phase==='victory-intro'){setPhase('result');return;}
 setRound(r=>r+1);setCards(null);setChoice(null);setSeconds(15);setPhase('choose');
 },phase==='choose'?1000:phase==='deal'?3000:phase==='reveal'?2000:phase==='victory-intro'?2200:5000);
 return ()=>window.clearTimeout(id);
 },[phase,seconds,winner,choice]);

 // Stage one: the actual top winner art rises from its measured position to the centre.
 const introSide=phase==='victory-intro'&&(winner==='Dragon'||winner==='Tiger')?winner:null;
 const [introAnchor,setIntroAnchor]=useState<CSSProperties|undefined>(undefined);
 useLayoutEffect(()=>{
   if(!introSide){setIntroAnchor(undefined);return;}
   const board=boardRef.current;
   const source=board?.querySelector<HTMLElement>('.dt-top-'+introSide.toLowerCase()+' img');
   if(!board||!source)return;
   const measure=()=>{
     const b=board.getBoundingClientRect(),r=source.getBoundingClientRect();
     if(!b.width||!b.height||!r.width||!r.height)return;
     const startX=r.left-b.left+r.width/2,startY=r.top-b.top+r.height/2;
     const endX=b.width/2,endY=Math.min(startY-b.height*.025,Math.max(b.height*.15,startY-b.width*.14));
     const finalWidth=Math.min(b.width*.54,b.height*.30,320);
     setIntroAnchor({left:startX+'px',top:startY+'px',width:r.width+'px','--dt-intro-dx':(endX-startX)+'px','--dt-intro-dy':(endY-startY)+'px','--dt-intro-scale':finalWidth/r.width} as CSSProperties);
   };
   measure();
   window.addEventListener('resize',measure);
   return ()=>window.removeEventListener('resize',measure);
 },[introSide,photoReady]);
 const dragonVictory=phase==='result'&&winner==='Dragon';
 const tigerVictory=phase==='result'&&winner==='Tiger';
 const [tigerAnchor,setTigerAnchor]=useState<CSSProperties|undefined>(undefined);
 useLayoutEffect(()=>{
 if(!tigerVictory){setTigerAnchor(undefined);return;}
 const board=boardRef.current;
 const panel=board?.querySelector<HTMLElement>('.dt-choice.dt-panel-tiger');
 if(!board||!panel)return;
 const measure=()=>{
 const b=board.getBoundingClientRect(),p=panel.getBoundingClientRect();
 if(!b.width||!b.height)return;
 const size=Math.min(b.width*.72,b.height*.44,390);
 const x=Math.min(b.width-size*.42,Math.max(size*.5,p.left-b.left+p.width*.5));
 const y=Math.min(b.height-size*.55,Math.max(size*.55,p.top-b.top+p.height*.49));
 setTigerAnchor({left:x/b.width*100+'%',top:y/b.height*100+'%',width:size/b.width*100+'%'});
 };
 measure();
 const observer=typeof ResizeObserver!=='undefined'?new ResizeObserver(measure):null;
 observer?.observe(board);observer?.observe(panel);
 window.addEventListener('resize',measure);
 return ()=>{observer?.disconnect();window.removeEventListener('resize',measure);};
 },[tigerVictory,photoReady]);
 const visible=phase==='reveal'||phase==='victory-intro'||phase==='result';
 const sides=['Dragon','Tiger'] as const;
 const actor=(side:'Dragon'|'Tiger',particles=false)=><span className="dt-actor"><img src={sideIcon[side]} alt="" width={96} height={96} draggable={false}/>{particles&&phase==='result'&&winner===side&&<span className="dt-energy" aria-hidden="true">{Array.from({length:14},(_,j)=><i key={j} style={{'--dt-angle':(j*360/14)+'deg','--dt-distance':(36+(j%4)*8)+'px',animationDelay:(j%7)*.13+'s'} as CSSProperties}/>)}</span>}</span>;
 const topBeast=(side:'Dragon'|'Tiger')=><span className={'dt-actor dt-top-beast dt-top-'+side.toLowerCase()} data-intro-hidden={introSide===side&&!!introAnchor} aria-hidden="true"><img src={'/assets/top-'+side.toLowerCase()+'.svg'} alt="" draggable={false} decoding="async"/></span>;
 return <main className="dt-screen"><style>{`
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

.dt-screen{min-height:100dvh;background:#08091e;color:#fff5cf;font-family:system-ui,sans-serif;display:flex;justify-content:center}
.dt-board{width:min(100%,540px);min-height:100dvh;position:relative;isolation:isolate;display:flex;flex-direction:column;box-sizing:border-box;overflow:hidden;background:linear-gradient(180deg,#020a25 0%,#091744 22%,#190f35 34%,#161036 76%,#0b1d54 91%,#49172c 100%);border-inline:2px solid #ad642c;box-shadow:0 0 55px #15297955}
.dt-board *{box-sizing:border-box}
.dt-art{position:absolute;inset:0;width:100%;height:100%;z-index:-1;pointer-events:none}
.dt-topbar{display:flex;align-items:center;justify-content:space-between;gap:6px;padding:12px 12px 0;z-index:2}
.dt-control{border:1px solid #b58a55;border-radius:22px;background:#0b1428b8;color:#ffe9a7;font:700 12px system-ui;padding:8px 12px;cursor:pointer}
.dt-control:focus-visible,.dt-choice:focus-visible{outline:3px solid white;outline-offset:2px}
.dt-brand{font-size:clamp(13px,3.8vw,19px);font-weight:900;color:#ffe5a0;text-shadow:0 2px 5px #000;text-align:center;letter-spacing:.06em}
.dt-arena{position:relative;min-height:clamp(160px,42vw,215px);display:grid;grid-template-columns:1fr auto 1fr;align-items:end;gap:4px;padding:0 5% 10px;margin-top:8px}
.dt-roof{position:absolute;inset:auto 0 0;width:100%;height:47%;z-index:-1;filter:drop-shadow(0 3px 3px #000)}
.dt-combatant{position:relative;display:flex;align-items:end;justify-content:center;gap:0;min-width:0}
.dt-combatant .dt-actor{width:clamp(60px,19vw,102px);height:auto;align-self:center;flex-shrink:0}
.dt-arena{position:relative;z-index:3}
.dt-combatant{overflow:visible}
.dt-combatant .dt-top-beast{display:block!important;visibility:visible!important;position:absolute;top:54%;width:clamp(145px,38vw,210px);height:auto;z-index:4;opacity:1;pointer-events:none;filter:drop-shadow(0 4px 8px #000b)}
.dt-combatant .dt-top-beast img{display:block!important;visibility:visible!important;opacity:1;width:100%;height:auto;max-width:none;animation:dtBreathe 5.5s ease-in-out infinite}
.dt-combatant .dt-top-dragon{left:-22%}
.dt-combatant .dt-top-tiger{right:-22%}
.dt-combatant .dt-card{position:relative;z-index:5}
.dt-combatant.dt-panel-tiger{flex-direction:row-reverse}
.dt-combatant .dt-actor img{filter:drop-shadow(0 0 8px var(--dt-aura))}
.dt-combatant[data-winner=true] .dt-actor img{animation:dtRoar 1.6s ease-in-out 3;filter:drop-shadow(0 0 14px var(--dt-aura))}
.dt-card{position:relative;z-index:1;flex-shrink:0;width:clamp(38px,12vw,65px);aspect-ratio: .72;border-radius:7px;border:2px solid #ffeac6;box-shadow:0 3px 8px #000b;display:grid;place-items:center;font-size:clamp(20px,6vw,33px);font-weight:900;animation:dtFlip .45s ease}
.dt-card[data-face=true]{background:linear-gradient(145deg,#fff9e9,#eadabf);color:#202031}
.dt-card[data-red=true]{color:#bd1728}
.dt-card[data-face=false]{background:repeating-linear-gradient(45deg,#762647,#762647 5px,#c4814c 6px,#762647 8px);color:#ffe3a2}
.dt-card[data-winning=true]{box-shadow:0 0 15px #ffdf6d;border-color:#fff4a0}
.dt-card small{position:absolute;top:3px;left:4px;font-size:.52em;line-height:1}
.dt-vs{font-weight:1000;font-style:italic;font-size:clamp(27px,8vw,45px);color:#fff0ac;text-shadow:0 2px #e76c26,0 0 12px #fb773b,0 4px 8px #000;align-self:end;margin-bottom:20px}
.dt-strip{border-block:2px solid #b66f3e;background:linear-gradient(90deg,#130d2e,#231c58,#130d2e);min-height:39px;display:flex;align-items:center;justify-content:center;padding:5px 8px;font-weight:800;color:#ffe28c;text-align:center;font-size:clamp(13px,4vw,19px)}
.dt-history{display:flex;gap:5px;align-items:center;min-height:34px;overflow-x:auto;scrollbar-width:none;border-bottom:2px solid #a9653c;background:#130c27d9;padding:6px 9px}
.dt-history-label{font-size:10px;color:#dfc6a0;flex-shrink:0}
.dt-result-chip{display:grid;place-items:center;flex-shrink:0;min-width:22px;height:23px;border-radius:6px;border:1px solid #ffffff80;font-size:12px;font-weight:900;box-shadow:inset 0 1px 4px #fff5}
.dt-result-chip[data-side=Dragon]{background:#4247c8}.dt-result-chip[data-side=Tiger]{background:#b96b23}.dt-result-chip[data-side=Tie]{background:#398d24}
.dt-choices{padding:13px 6% 0;display:grid;grid-template-columns:1fr 1fr;gap:10px}
.dt-choice{appearance:none;position:relative;isolation:isolate;overflow:hidden;display:flex;flex-direction:column;align-items:center;padding:0;border:2px solid var(--dt-aura);border-radius:14px;background:var(--dt-bg);color:#fff;box-shadow:0 0 11px var(--dt-glow),inset 0 0 22px var(--dt-glow);text-align:center;cursor:pointer;min-width:0;min-height:clamp(175px,45vw,245px);font:inherit;transition:filter .2s,box-shadow .2s}
.dt-choice:disabled{cursor:default;opacity:1}
.dt-choice.dt-panel-dragon{--dt-aura:#85c9ff;--dt-glow:#2758fc;--dt-bg:linear-gradient(180deg,#1614a0,#243bd0 52%,#3927b4)}
.dt-choice.dt-panel-tiger{--dt-aura:#ffca63;--dt-glow:#ff7900;--dt-bg:linear-gradient(180deg,#a84008,#ed8005 60%,#a94b09)}
.dt-choice.dt-panel-tie{grid-column:1/-1;--dt-aura:#a6f85d;--dt-glow:#42ae0a;--dt-bg:linear-gradient(180deg,#175e04,#318e0d 55%,#1c6708);min-height:clamp(112px,28vw,155px)}
.dt-choice::before{content:'';position:absolute;inset:18% 0 12%;z-index:-1;background:linear-gradient(145deg,#ffffff26,transparent 35%),radial-gradient(ellipse at 50% 100%,var(--dt-aura),transparent 70%);opacity:.43}
.dt-choice::after{content:'';position:absolute;bottom:15%;left:0;right:0;height:30%;background:var(--dt-aura);opacity:.13;clip-path:polygon(0 90%,0 68%,11% 29%,21% 72%,37% 2%,49% 60%,64% 15%,75% 62%,90% 27%,100% 74%,100% 100%,0 100%);z-index:-1}
.dt-choice[aria-pressed=true]{outline:2px solid #fff7c8;outline-offset:2px;filter:brightness(1.13)}
.dt-choice[data-winner=true]{animation:dtPanelGlow 1.1s ease-in-out infinite}
.dt-choice-count{width:100%;padding:5px 4px;font-weight:900;font-size:clamp(14px,4.3vw,24px);color:#bcff66;background:#0002;border-bottom:1px solid #ffffff36;text-shadow:0 1px 3px #000}
.dt-choice-middle{flex:1;display:flex;flex-direction:column;align-items:center;justify-content:center;width:100%;padding:5px 2px;position:relative;min-height:0}
.dt-choice .dt-actor{width:clamp(58px,22vw,116px);height:auto}
.dt-choice .dt-actor img{filter:drop-shadow(0 0 9px var(--dt-aura))}
.dt-choice-name{font-size:clamp(23px,7vw,40px);font-weight:1000;line-height:1.08;letter-spacing:-.04em;text-shadow:0 2px 3px #000b,0 0 2px #fff}
.dt-choice-sub{font-size:11px;font-weight:750;color:#fff6df;margin-top:4px}
.dt-choice-foot{width:100%;padding:5px;font-weight:900;font-size:clamp(14px,4.5vw,23px);color:#ffe76c;background:#0003;border-top:1px solid #ffffff36;text-shadow:0 1px 3px #000}
.dt-period{padding:9px 12px;text-align:center;color:#c6b7d6;font-size:12px}
.dt-period strong{color:#fff4d1}
.dt-landscape-space{flex:1;min-height:clamp(75px,20vw,130px)}
.dt-bottom{position:relative;padding:12px 10px max(14px,env(safe-area-inset-bottom));border-top:2px solid #e49a4e;background:linear-gradient(#6c283e,#351226);display:flex;align-items:center;justify-content:space-between;gap:8px}
.dt-score{border:1px solid #cf8a4d;border-radius:24px;background:#2c101c;color:#ffe480;padding:6px 16px;font-size:13px;font-weight:900;text-align:center}
.dt-rules{font-size:11px;color:#f7dfba;max-width:100%;padding:8px 14px;background:#1d1025}
.dt-rules summary{cursor:pointer}
@media(max-width:360px){.dt-arena{padding-inline:2%}.dt-topbar{padding-inline:8px}.dt-control{padding:7px 8px}.dt-choices{gap:8px;padding-inline:4%}.dt-choice-name{font-size:25px}}
@media(prefers-reduced-motion:reduce){.dt-choice,.dt-combatant .dt-actor img{animation:none!important}}

/* Original reference artwork mode. Activate only after the WebP loads. */
.dt-reference-image{position:absolute;inset:0;width:100%;height:100%;object-fit:fill;pointer-events:none;z-index:-1;visibility:hidden}
.dt-board.dt-photo{display:block;aspect-ratio:941/1672;min-height:0;container-type:inline-size;border:0;background:#080b27;overflow:hidden}
.dt-photo .dt-reference-image{visibility:visible}
.dt-photo .dt-art,.dt-photo .dt-roof,.dt-photo .dt-landscape-space{display:none}
.dt-photo .dt-topbar{position:absolute;top:1.2%;left:2%;right:2%;padding:0}
.dt-photo .dt-arena{position:absolute;top:16.3%;left:0;right:0;height:11.6%;min-height:0;margin:0;padding:0;display:block}
.dt-photo .dt-combatant .dt-actor{display:none}
.dt-photo .dt-combatant{align-items:center}
.dt-photo .dt-vs{margin:0;align-self:center;font-size:clamp(19px,7cqw,38px)}
.dt-photo .dt-card{width:clamp(26px,11cqw,59px);font-size:clamp(17px,5cqw,29px)}
.dt-photo .dt-strip{position:absolute;left:6%;right:6%;top:28.5%;height:3.2%;min-height:0;padding:0 4px;border-block:1px solid #b66f3e;background:linear-gradient(90deg,#130d2e99,#231c58b8,#130d2e99);font-size:clamp(11px,3.5cqw,19px);z-index:4}
.dt-photo .dt-history{position:absolute;left:6%;right:6%;top:32.1%;height:3.4%;min-height:0;padding:0 4px;border-bottom:1px solid #b66f3e;background:#130c2788;z-index:4}
.dt-photo .dt-result-chip{min-width:clamp(15px,5cqw,25px);height:clamp(15px,4.8cqw,24px);font-size:clamp(9px,2.5cqw,13px)}
.dt-photo .dt-choices{position:absolute;inset:0;display:block;padding:0;pointer-events:none}
.dt-photo .dt-choice{position:absolute;display:flex;pointer-events:auto;padding:0;border:0;border-radius:4cqw;box-shadow:none;background:transparent;min-height:0;overflow:hidden}
.dt-photo .dt-choice::before,.dt-photo .dt-choice::after{display:none}
.dt-photo .dt-choice.dt-panel-tie{left:8.2%;top:39.15%;width:83.6%;height:13.7%}
.dt-photo .dt-choice.dt-panel-dragon{left:8.1%;top:54.35%;width:40.8%;height:26.4%}
.dt-photo .dt-choice.dt-panel-tiger{left:51.1%;top:54.35%;width:40.8%;height:26.4%}
.dt-photo .dt-choice-count,.dt-photo .dt-choice-foot,.dt-photo .dt-choice-sub{position:absolute;display:grid;place-items:center;font-size:clamp(10px,3.5cqw,19px);line-height:1.1;font-weight:900;padding:0;text-shadow:0 1px 2px #000;border:0}
.dt-photo .dt-choice-count{top:1%;left:19%;width:62%;height:14%;border-radius:8px;color:#c9ff6e;background:var(--dt-mask-top)}
.dt-photo .dt-panel-tie .dt-choice-count{top:1%;height:22%;left:34%;width:32%}
.dt-photo .dt-panel-dragon{--dt-mask-top:#211db6;--dt-mask-bottom:#2211aa;--dt-mask-mid:#322ed1}
.dt-photo .dt-panel-tiger{--dt-mask-top:#bd5003;--dt-mask-bottom:#a94604;--dt-mask-mid:#dc6905}
.dt-photo .dt-panel-tie{--dt-mask-top:#217900;--dt-mask-bottom:#2d8c00;--dt-mask-mid:#358b07}
.dt-photo .dt-choice-middle{position:absolute;inset:0;padding:0;display:block;pointer-events:none}
.dt-photo .dt-choice-name{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%)}
.dt-photo .dt-choice-sub{left:25%;width:50%;top:71%;height:13%;border-radius:5px;background:var(--dt-mask-mid);color:#fff9df;font-size:clamp(9px,2.8cqw,15px)}
.dt-photo .dt-panel-tie .dt-choice-sub{top:56%;left:36%;width:28%;height:20%}
.dt-photo .dt-choice-foot{left:22%;width:56%;bottom:1%;height:12%;border-radius:7px;background:var(--dt-mask-bottom)}
.dt-photo .dt-panel-tie .dt-choice-foot{left:36%;width:28%;height:19%;bottom:1%}
.dt-photo .dt-choice .dt-actor{position:absolute;left:23%;top:18%;width:54%;height:45%;opacity:0;transition:opacity .3s}
.dt-photo .dt-choice[data-winner=true] .dt-actor{opacity:1}
.dt-photo .dt-choice[aria-pressed=true]{outline:2px solid #fff7c8;outline-offset:-3px;filter:none}
.dt-photo .dt-period{position:absolute;top:81.3%;left:6%;right:6%;padding:2px;background:#16102caa;border-radius:8px;font-size:clamp(10px,2.8cqw,15px)}
.dt-photo .dt-bottom{position:absolute;top:91.5%;left:4%;right:4%;height:3.1%;padding:0;border:0;background:transparent}
.dt-photo .dt-bottom>span:not(.dt-score){font-size:clamp(8px,2.1cqw,12px)!important;text-shadow:0 2px 3px #000}
.dt-photo .dt-score{border:0;background:#2d101b;padding:3px 12px;font-size:clamp(10px,3cqw,16px)}
.dt-photo .dt-rules{position:absolute;bottom:.6%;left:4%;right:4%;z-index:5;background:#251027e8;border-radius:8px;padding:4px 8px}

/* Separate character layer escapes the Dragon panel, without obstructing game controls. */
.dt-board:not(.dt-photo) .dt-choices{position:relative}
.dt-dragon-emerge{position:absolute;left:28%;top:66%;width:76%;aspect-ratio:1;z-index:4;pointer-events:none;transform:translate(-50%,-50%);isolation:isolate}
.dt-photo .dt-dragon-emerge{top:62.2%;left:27.65%}
.dt-dragon-character{position:absolute;inset:0;width:100%;height:100%;object-fit:contain;filter:drop-shadow(0 0 6px #d1fbff) drop-shadow(0 0 16px #1baaff);transform-origin:50% 67%;animation:dtDragonEmerge 4.75s ease-in-out both;will-change:transform,opacity}
.dt-dragon-portal{position:absolute;left:24%;right:24%;top:64%;height:20%;border:3px solid #97f8ff;border-radius:50%;background:radial-gradient(ellipse,#e9ffffc9,#1ec9ff65 30%,#2c68f12b 60%,transparent 74%);box-shadow:0 0 22px #23c7ff,inset 0 0 18px #43cfff;animation:dtDragonPortal 4.75s ease-out both}
.dt-dragon-sparks{position:absolute;inset:0;animation:dtDragonSparkLayer 4.75s ease-in-out both}
.dt-dragon-sparks i{position:absolute;left:50%;top:58%;width:clamp(3px,1vw,7px);height:clamp(3px,1vw,7px);background:#d7ffff;box-shadow:0 0 10px #16d5ff;clip-path:polygon(50% 0,100% 50%,50% 100%,0 50%);animation:dtDragonSpark 1.3s var(--dt-delay) ease-out infinite}
.dt-choice.dt-panel-dragon[data-winner=true] .dt-actor{visibility:hidden}
@keyframes dtDragonEmerge{0%{opacity:0;transform:translate(0,22%) scale(.18) rotate(-8deg)}12%{opacity:1;transform:translate(1%,7%) scale(.5) rotate(-4deg)}32%{opacity:1;transform:translate(17%,-18%) scale(1.05) rotate(3deg)}48%{opacity:1;transform:translate(17%,-21%) scale(1.10) rotate(-3deg)}64%{opacity:1;transform:translate(15%,-16%) scale(1.01) rotate(2deg)}79%{opacity:1;transform:translate(17%,-20%) scale(1.07) rotate(-2deg)}100%{opacity:0;transform:translate(0,20%) scale(.24)}}
@keyframes dtDragonPortal{0%{opacity:0;transform:scale(.25)}14%,32%{opacity:1;transform:scale(1.05)}60%{opacity:.65;transform:scale(.88)}86%{opacity:.8;transform:scale(1)}100%{opacity:0;transform:scale(.18)}}
@keyframes dtDragonSpark{0%{opacity:0;transform:rotate(var(--dt-angle)) translateX(12px) scale(.5)}20%{opacity:1}100%{opacity:0;transform:rotate(var(--dt-angle)) translateX(var(--dt-reach)) scale(.1)}}
@keyframes dtDragonSparkLayer{0%,100%{opacity:0}12%,83%{opacity:1}}
@media(prefers-reduced-motion:reduce){.dt-dragon-character{animation:none;transform:translate(12%,-12%) scale(.82);opacity:1}.dt-dragon-portal,.dt-dragon-sparks{display:none}}

/* Cinematic ice-dragon victory: depth, curling energy and a forward lunge. */
.dt-dragon-emerge{width:82%;z-index:8;perspective:700px}
.dt-dragon-character{filter:drop-shadow(0 0 5px #a9f8ff) drop-shadow(0 0 13px #159dff);animation:dtDragonCinematic 4.75s both}
.dt-dragon-portal{left:24%;right:24%;top:64%;height:23%;border:2px solid #9afaff;box-shadow:0 0 14px #23c7ff,inset 0 0 26px #43cfff}
.dt-dragon-vortex{position:absolute;inset:12% 8% 10%;pointer-events:none;border-radius:50%;background:conic-gradient(from 20deg,transparent 0deg,#0dd1ff70 46deg,#d5ffffbb 65deg,transparent 110deg,transparent 180deg,#1a7eff70 220deg,#a3faffaa 240deg,transparent 290deg);mask-image:radial-gradient(ellipse,transparent 42%,#000 57%,#000 68%,transparent 75%);animation:dtVortexLife 4.75s both}
.dt-dragon-wave{position:absolute;left:21%;top:27%;width:58%;height:58%;border:2px solid #d0fbff;border-radius:50%;box-shadow:0 0 12px #00b8ff,inset 0 0 10px #279fff;animation:dtIceWave 1.5s .65s ease-out 2 both;opacity:0}
.dt-choice.dt-panel-dragon[data-winner=true]{box-shadow:0 0 15px #51bcff,inset 0 0 30px #43adff}
@keyframes dtDragonCinematic{0%{opacity:0;transform:translate(0,20%) scale(.14) rotate(-13deg)}9%{opacity:.7;transform:translate(0,8%) scale(.42) rotate(-6deg)}24%{opacity:1;transform:translate(14%,-8%) scale(.91) rotate(5deg)}38%{opacity:1;transform:translate(17%,-12%) scale(1.05) rotate(-5deg)}48%{opacity:1;transform:translate(19%,-4%) scale(1.18) rotate(-9deg)}61%{opacity:1;transform:translate(15%,-13%) scale(1.05) rotate(2deg)}76%{opacity:1;transform:translate(16%,-8%) scale(1.09) rotate(-4deg)}86%{opacity:1;transform:translate(10%,0) scale(.85)}100%{opacity:0;transform:translate(0,20%) scale(.12)}}
@keyframes dtVortexLife{0%{opacity:0;transform:scale(.3) rotate(0)}20%{opacity:.9;transform:scale(.93) rotate(80deg)}70%{opacity:.75;transform:scale(1.12) rotate(360deg)}100%{opacity:0;transform:scale(.24) rotate(540deg)}}
@keyframes dtIceWave{0%{opacity:0;transform:scale(.35)}20%{opacity:.75}100%{opacity:0;transform:scale(1.6)}}
@media(prefers-reduced-motion:reduce){.dt-dragon-character{animation:none!important;transform:translate(12%,-12%) scale(.82);opacity:1}.dt-dragon-wave,.dt-dragon-vortex{display:none}}

/* Tiger-only victory overlay; its source panel remains clipped but the overlay is a sibling. */
.dt-tiger-emerge{position:absolute;left:72%;top:66%;width:82%;aspect-ratio:1;z-index:8;pointer-events:none;transform:translate(-50%,-50%);isolation:isolate;perspective:700px}
.dt-photo .dt-tiger-emerge{top:62.2%;left:72.35%}
.dt-tiger-character{position:absolute;inset:0;width:100%;height:100%;object-fit:contain;filter:drop-shadow(0 0 6px #ffdb88) drop-shadow(0 0 14px #ff7900);transform-origin:50% 67%;animation:dtTigerCinematic 4.75s both;will-change:transform,opacity}
.dt-tiger-portal{position:absolute;left:24%;right:24%;top:64%;height:23%;border:2px solid #ffd36a;border-radius:50%;background:radial-gradient(ellipse,#fff1c9,#ffae2f66 30%,#ff5a002b 60%,transparent 74%);box-shadow:0 0 14px #ff9d00,inset 0 0 26px #ffb347;animation:dtDragonPortal 4.75s ease-out both}
.dt-tiger-vortex{position:absolute;inset:12% 8% 10%;border-radius:50%;background:conic-gradient(from 20deg,transparent 0deg,#ff8c0070 46deg,#fff1a8bb 65deg,transparent 110deg,transparent 180deg,#ff5a0070 220deg,#ffd76aaa 240deg,transparent 290deg);mask-image:radial-gradient(ellipse,transparent 42%,#000 57%,#000 68%,transparent 75%);animation:dtTigerVortex 4.75s both}
.dt-tiger-wave{position:absolute;left:21%;top:27%;width:58%;height:58%;border:2px solid #ffe19b;border-radius:50%;box-shadow:0 0 12px #ff9d00,inset 0 0 10px #ffb347;animation:dtIceWave 1.5s .65s ease-out 2 both;opacity:0}
.dt-tiger-sparks{position:absolute;inset:0;animation:dtDragonSparkLayer 4.75s ease-in-out both}
.dt-tiger-sparks i{position:absolute;left:50%;top:58%;width:clamp(3px,1vw,7px);height:clamp(4px,1.5vw,10px);background:#ffe6a3;box-shadow:0 0 10px #ff8c00;border-radius:50%;animation:dtDragonSpark 1.3s var(--dt-delay) ease-out infinite}
.dt-choice.dt-panel-tiger[data-winner=true] .dt-actor{visibility:hidden}
.dt-choice.dt-panel-tiger[data-winner=true]{box-shadow:0 0 15px #ffb547,inset 0 0 30px #ff9500}
@keyframes dtTigerCinematic{0%{opacity:0;transform:translate(0,20%) scale(.14) rotate(13deg)}9%{opacity:.7;transform:translate(0,8%) scale(.42) rotate(6deg)}24%{opacity:1;transform:translate(-14%,-8%) scale(.91) rotate(-5deg)}38%{opacity:1;transform:translate(-17%,-12%) scale(1.05) rotate(5deg)}48%{opacity:1;transform:translate(-19%,-4%) scale(1.18) rotate(9deg)}61%{opacity:1;transform:translate(-15%,-13%) scale(1.05) rotate(-2deg)}76%{opacity:1;transform:translate(-16%,-8%) scale(1.09) rotate(4deg)}86%{opacity:1;transform:translate(-10%,0) scale(.85)}100%{opacity:0;transform:translate(0,20%) scale(.12)}}
@keyframes dtTigerVortex{0%{opacity:0;transform:scale(.3) rotate(0)}20%{opacity:.9;transform:scale(.93) rotate(-80deg)}70%{opacity:.75;transform:scale(1.12) rotate(-360deg)}100%{opacity:0;transform:scale(.24) rotate(-540deg)}}
@media(prefers-reduced-motion:reduce){.dt-tiger-character{animation:none!important;transform:translate(-12%,-12%) scale(.82);opacity:1}.dt-tiger-portal,.dt-tiger-vortex,.dt-tiger-wave,.dt-tiger-sparks{display:none}}

/* Tiger emerges from the right panel into the center foreground. */
.dt-tiger-emerge{width:88%;z-index:30;overflow:visible}
.dt-photo .dt-tiger-emerge{left:72.35%;top:65%}
.dt-tiger-character{transform-origin:50% 85%;animation:dtTigerBreakout 4.75s linear both}
@keyframes dtTigerBreakout{
0%{opacity:0;transform:translate3d(0,19%,0) scale(.08);clip-path:inset(85% 0 0 0)}
8%{opacity:1;transform:translate3d(0,7%,0) scale(.28);clip-path:inset(35% 0 0 0)}
20%{opacity:1;transform:translate3d(-12%,-17%,0) scale(.65);clip-path:inset(0)}
36%{opacity:1;transform:translate3d(-25%,-29%,0) scale(1.04);clip-path:inset(0)}
48%{opacity:1;transform:translate3d(-25%,-24%,0) scale(1.13);clip-path:inset(0)}
60%{opacity:1;transform:translate3d(-24%,-28%,0) scale(1.02);clip-path:inset(0)}
77%{opacity:1;transform:translate3d(-25%,-26%,0) scale(1.07);clip-path:inset(0)}
88%{opacity:1;transform:translate3d(-10%,-8%,0) scale(.65);clip-path:inset(0)}
100%{opacity:0;transform:translate3d(0,19%,0) scale(.08);clip-path:inset(85% 0 0 0)}
}
@media(prefers-reduced-motion:reduce){.dt-tiger-character{animation:none!important;transform:translate(-25%,-20%) scale(.9);clip-path:none;opacity:1}}

.dt-choice-sub{font-size:clamp(20px,5.5vw,32px);font-weight:900;line-height:1.1;color:#fff; text-shadow:0 2px 3px #000,1px 0 #fff}
.dt-photo .dt-choice-sub{font-size:clamp(17px,5.5cqw,30px);font-weight:900;line-height:1;top:71%;height:13%;margin:0;background:var(--dt-mask-mid);color:#fff;text-shadow:0 2px 3px #000}
.dt-photo .dt-panel-tie .dt-choice-sub{top:56%;height:20%;font-size:clamp(19px,6cqw,34px)}
.dt-choice-count,.dt-choice-foot{min-height:1.5em}
.dt-photo .dt-choice-count,.dt-photo .dt-choice-foot{min-height:0}

/* Reference WebP dashboard skin, free practice only */
.dt-svg{display:block;width:100%;height:auto;object-fit:contain;user-select:none}
.dt-svg-btn{appearance:none;border:0;background:transparent;padding:0;display:grid;place-items:center;cursor:pointer;min-width:0;color:#fff}
.dt-svg-btn:focus-visible{outline:2px solid #fff;outline-offset:3px;border-radius:8px}
.dt-svg-btn:disabled{opacity:.55;cursor:default}
.dt-topbar .dt-svg-btn{width:12%;max-width:52px}
.dt-topbar .dt-brand{padding:5px 9px;border:1px solid #d4a455;border-radius:7px;background:linear-gradient(#784322,#2b1622);line-height:1.2}
.dt-demo-label{display:block;font-size:.62em;letter-spacing:0;color:#fff8da}
.dt-photo .dt-topbar{top:3.2%;z-index:10}
/* Use the background's VS/roof coordinates, not grid auto-placement. */
.dt-photo .dt-combatant{position:absolute;top:0;bottom:0;width:50%;display:block;isolation:auto;overflow:visible;pointer-events:none}
.dt-photo .dt-combatant.dt-panel-dragon{left:0}
.dt-photo .dt-combatant.dt-panel-tiger{right:0}
.dt-photo .dt-combatant .dt-card{position:absolute;top:50%;translate:-50% -50%;margin:0}
.dt-photo .dt-combatant.dt-panel-dragon .dt-card{left:71%}
.dt-photo .dt-combatant.dt-panel-tiger .dt-card{left:29%}
.dt-photo .dt-combatant .dt-top-beast{top:50%;transform:translateY(-50%);width:74%;max-width:none;height:135%;margin:0;display:grid!important;place-items:center}
.dt-photo .dt-combatant .dt-top-beast img{width:100%;max-height:100%;object-fit:contain}
.dt-photo .dt-combatant .dt-top-dragon{left:-21%}
.dt-photo .dt-combatant .dt-top-tiger{right:-21%}
.dt-photo .dt-combatant .dt-top-dragon img{animation:dtTopDragonMove 5.5s ease-in-out infinite}
.dt-photo .dt-combatant .dt-top-tiger img{animation:dtTopTigerMove 6s ease-in-out infinite}
@keyframes dtTopDragonMove{0%,100%{transform:translate(0,0) rotate(-1deg)}50%{transform:translate(3px,-3px) rotate(1.5deg)}}
@keyframes dtTopTigerMove{0%,100%{transform:translate(0,0) rotate(1deg)}50%{transform:translate(-3px,-3px) rotate(-1.5deg)}}
.dt-photo .dt-card{width:min(15cqw,81px);max-height:95%;aspect-ratio:104/131}
.dt-vs .dt-svg{width:100%;max-height:100%;object-fit:contain}
.dt-photo .dt-vs{display:none!important;visibility:hidden!important}
.dt-card .dt-card-art{position:absolute;inset:0;width:100%;height:100%;object-fit:fill;border-radius:5px}
.dt-history .dt-svg-btn{flex:0 0 auto;width:9%;margin-left:auto}
.dt-history .dt-result-chip{border:0;background:transparent;box-shadow:none}
.dt-result-chip .dt-svg{height:100%;width:100%}
.dt-photo .dt-history .dt-svg-btn{height:100%;width:9%;max-width:42px}
.dt-photo .dt-history .dt-svg-btn .dt-svg{height:100%;width:100%;object-fit:contain}
.dt-photo .dt-result-chip{min-width:0;width:5.1cqw;height:min(5.1cqw,100%)}
.dt-photo .dt-choice-count{top:1%;left:15%;width:70%;height:13%;background:var(--dt-mask-top)}
.dt-photo .dt-panel-tie .dt-choice-count{top:1%;left:32%;width:36%;height:23%}
.dt-photo .dt-choice-foot{left:25%;width:50%;bottom:1%;height:12%;background:var(--dt-mask-bottom)}
.dt-photo .dt-panel-tie .dt-choice-foot{left:40%;width:20%;height:20%}
.dt-photo .dt-choice-sub{background:transparent;opacity:0}
.dt-marker{position:absolute;left:50%;top:43%;transform:translate(-50%,-50%);width:24%;z-index:3;filter:drop-shadow(0 0 6px #fff8);clip-path:circle(48%)}
.dt-panel-tie .dt-marker{width:12%;top:50%;left:72%}
.dt-profiles{display:grid;grid-template-columns:repeat(6,1fr);gap:3px;padding:0 8px;pointer-events:none}
.dt-profile{display:flex;flex-direction:column;align-items:center;min-width:0}
.dt-profile .dt-svg{aspect-ratio:1;object-fit:cover;clip-path:ellipse(48% 48% at 50% 49%)}
.dt-profile small{font-size:clamp(7px,2.1cqw,11px);line-height:1;background:#1a1025eb;border:1px solid #c68a41;border-radius:10px;padding:3px 4px;white-space:nowrap;color:#ffe0a2}
.dt-photo .dt-profiles{position:absolute;inset:0;display:block;padding:0;z-index:6}
.dt-photo .dt-profile{position:absolute;width:15%;transform:translateY(-50%)}
.dt-photo .dt-profile:nth-child(1){top:41.3%;left:0}
.dt-photo .dt-profile:nth-child(2){top:41.3%;right:0}
.dt-photo .dt-profile:nth-child(3){top:56.1%;left:0}
.dt-photo .dt-profile:nth-child(4){top:56.1%;right:0}
.dt-photo .dt-profile:nth-child(5){top:68.9%;left:0}
.dt-photo .dt-profile:nth-child(6){top:68.9%;right:0}
.dt-toolbar{display:grid;grid-template-columns:repeat(5,1fr);gap:5px;align-items:center;padding:4px 12px}
.dt-toolbar .dt-svg-btn{max-width:65px;width:100%;justify-self:center}
.dt-toolbar .dt-svg{aspect-ratio:1;clip-path:circle(48%)}
.dt-toolbar .dt-svg-btn[aria-pressed=true]{filter:drop-shadow(0 0 5px #ffe66b);outline:2px solid #ffe66b;border-radius:50%}
.dt-bottom{display:grid;grid-template-columns:1fr 1fr 2fr 1fr 1fr}
.dt-photo .dt-bottom{top:86.8%;left:3%;right:3%;height:7%;z-index:9;display:grid;grid-template-columns:1fr 1fr 2fr 1fr 1fr;gap:4px}
.dt-bottom .dt-svg-btn{width:100%;max-width:52px;justify-self:center}
.dt-bottom .dt-score{font-size:clamp(9px,3cqw,16px);padding:4px 5px;white-space:nowrap}
.dt-photo .dt-toolbar{position:absolute;left:3%;right:3%;top:94%;height:5.5%;padding:0;z-index:10}
.dt-photo .dt-toolbar .dt-svg-btn{height:100%;width:auto;aspect-ratio:1}
.dt-photo .dt-toolbar .dt-svg{height:100%;width:100%}
.dt-photo .dt-rules{top:82.5%;bottom:auto;left:19%;right:19%;z-index:12;text-align:center;background:#100c25cf}
.dt-photo .dt-demo-flight-layer.dt-demo-flight-front{z-index:55}
.dt-photo .dt-demo-flight-layer.dt-demo-flight-front .dt-demo-flight{width:12%;max-width:48px;filter:drop-shadow(0 0 8px #ffd746)}
.dt-player-modal{position:absolute;z-index:50;left:5%;right:5%;top:19%;max-height:66%;overflow:hidden;border:2px solid #d48a45;border-radius:12px;background:#24101eef;box-shadow:0 0 0 999px #0009,0 8px 28px #000c;color:#ffe3ab;padding:10px}
.dt-player-modal-tabs{display:grid;grid-template-columns:1fr 1fr;gap:8px;padding:0 8% 10px}
.dt-player-modal-tabs button{border:0;border-radius:9px;padding:10px 5px;background:linear-gradient(#f2c31a,#cb6810);color:#fff5d6;font-weight:900;font-size:clamp(13px,4cqw,19px)}
.dt-player-modal-tabs button[aria-pressed=true]{background:linear-gradient(#ffda27,#ec8e11);box-shadow:0 0 10px #ffd642}
.dt-player-close{position:absolute;top:5px;right:7px;background:none;border:0;color:#fff0d0;font-size:28px;z-index:2}
.dt-player-list{display:flex;flex-direction:column;gap:6px;overflow-y:auto;max-height:min(52cqh,52dvh);padding:4px;overscroll-behavior:contain;touch-action:pan-y}
.dt-player-row{flex-shrink:0;display:grid;grid-template-columns:54px minmax(0,1fr) auto;align-items:center;gap:10px;padding:7px 9px;border:1px solid #b8734c;border-radius:9px;background:#84442c}
.dt-player-row img{width:52px;height:52px;object-fit:contain}
.dt-player-name{overflow:hidden;text-overflow:ellipsis;white-space:nowrap;color:#ffe5c3}
.dt-player-amount{font-weight:900;color:#ffd83d;white-space:nowrap;font-size:clamp(13px,3.5cqw,18px)}
.dt-profit-bump{position:absolute;top:-12%;left:0;color:#fff13d;font-size:clamp(12px,4cqw,20px);font-weight:1000;text-shadow:0 2px 4px #b34b00,0 0 8px #ffd92e;white-space:nowrap;animation:dtProfitPop 1.8s ease-out both;z-index:12}
@keyframes dtProfitPop{0%{opacity:0;transform:translateY(10px) scale(.7)}20%,65%{opacity:1;transform:translateY(-8px) scale(1.1)}100%{opacity:0;transform:translateY(-28px) scale(.95)}}
.dt-info{position:absolute;left:9%;right:9%;top:79%;z-index:15;border:1px solid #e7b76a;border-radius:10px;background:#160f29f5;color:#fff2ce;padding:9px 12px;font-size:clamp(11px,3cqw,15px);box-shadow:0 4px 12px #0009}
.dt-info button{float:right;background:none;border:0;color:#fff;font-size:17px;cursor:pointer}

/* Animated WebP demo chips; their counters increment only when they arrive. */
.dt-demo-flight-layer{position:absolute;inset:0;pointer-events:none;z-index:7;overflow:hidden}
.dt-demo-flight{position:absolute;width:7%;max-width:42px;aspect-ratio:1;transform:translate(-50%,-50%);animation:dtDemoFly .70s cubic-bezier(.22,.66,.38,1) both;filter:drop-shadow(0 2px 3px #0009)}
.dt-demo-flight .dt-svg,.dt-demo-pile-chip .dt-svg{width:100%;height:100%;object-fit:contain;clip-path:circle(47%)}
.dt-demo-pile{position:absolute;inset:0;pointer-events:none;z-index:2;overflow:hidden}
.dt-demo-pile-chip{position:absolute;width:17%;max-width:35px;aspect-ratio:1;transform:translate(-50%,-50%) rotate(var(--dt-chip-rot));animation:dtDemoLand .18s ease-out both;filter:drop-shadow(0 1px 2px #000b)}
.dt-panel-tie .dt-demo-pile-chip{width:7.5%}
.dt-choice-count{position:relative;z-index:4;font-size:clamp(11px,3.1vw,18px)}
.dt-photo .dt-choice-count{font-size:clamp(10px,3.4cqw,18px)}
.dt-demo-count-label{font-size:.66em;color:#fff9dd;margin-right:3px;white-space:nowrap}
.dt-photo .dt-profile-enter{animation:dtPlayerJoin .8s cubic-bezier(.18,.72,.3,1) both}
@keyframes dtPlayerJoin{0%{opacity:0;transform:scale(.45) translateY(12px);filter:brightness(1.8)}65%{opacity:1;transform:scale(1.12) translateY(-3px);filter:brightness(1.3)}100%{opacity:1;transform:scale(1) translateY(0);filter:none}}
.dt-photo .dt-profile{width:13%}
.dt-photo .dt-profile .dt-svg{aspect-ratio:1.08}
.dt-photo .dt-choice-middle .dt-choice-name,.dt-photo .dt-choice-sub{z-index:3}
.dt-choice-foot{z-index:4}
@keyframes dtDemoFly{0%{left:var(--dt-sx);top:var(--dt-sy);opacity:1;transform:translate(-50%,-50%) rotate(-90deg) scale(.65)}48%{left:var(--dt-mx);top:var(--dt-my);opacity:1;transform:translate(-50%,-50%) rotate(120deg) scale(1.12)}100%{left:var(--dt-ex);top:var(--dt-ey);opacity:1;transform:translate(-50%,-50%) rotate(var(--dt-chip-rot)) scale(.85)}}
@keyframes dtDemoLand{0%{opacity:.6;transform:translate(-50%,-50%) rotate(var(--dt-chip-rot)) scale(1.25)}100%{opacity:1;transform:translate(-50%,-50%) rotate(var(--dt-chip-rot)) scale(1)}}
@media(prefers-reduced-motion:reduce){.dt-demo-flight-layer{display:none}.dt-demo-pile-chip{animation:none}}
@media (prefers-reduced-motion: reduce) and (max-width: 600px) {
  .dt-photo .dt-demo-flight-layer { display: block; }
  .dt-photo .dt-demo-flight { animation-duration: 1.68s; }
  .dt-photo .dt-dragon-character { animation: dtDragonCinematic 2.2s ease-out both !important; }
  .dt-photo .dt-tiger-foreground .dt-tiger-character { animation: dtTigerVisibleVictory 2.2s ease-out both !important; }
}

/* Winner entrance: move the top artwork first, then mount the existing panel victory animation. */
.dt-top-beast[data-intro-hidden=true]{opacity:0!important}
.dt-top-victory-intro{position:absolute;z-index:41;pointer-events:none;aspect-ratio:2;transform-origin:center;animation:dtTopWinnerEntrance 2.2s ease-in-out both;will-change:transform,opacity}
.dt-top-victory-intro img{display:block;width:100%;height:100%;object-fit:contain}
@keyframes dtTopWinnerEntrance {
  0%{opacity:1;transform:translate3d(-50%,-50%,0) scale(1)}
  20%{opacity:1;transform:translate3d(calc(-50% + var(--dt-intro-dx)*.15),calc(-50% + var(--dt-intro-dy)*.75),0) scale(1.06)}
  62%,82%{opacity:1;transform:translate3d(calc(-50% + var(--dt-intro-dx)),calc(-50% + var(--dt-intro-dy)),0) scale(var(--dt-intro-scale))}
  100%{opacity:0;transform:translate3d(calc(-50% + var(--dt-intro-dx)),calc(-50% + var(--dt-intro-dy) - 5px),0) scale(var(--dt-intro-scale))}
}
@media(prefers-reduced-motion:reduce){.dt-top-victory-intro{animation:none!important;opacity:1;transform:translate3d(calc(-50% + var(--dt-intro-dx)),calc(-50% + var(--dt-intro-dy)),0) scale(var(--dt-intro-scale))}}
/* Tiger-only foreground fix. Keep the existing board dimensions and Dragon animation. */
.dt-tiger-foreground{position:absolute;inset:0;z-index:40;pointer-events:none;isolation:isolate;overflow:visible}
.dt-tiger-foreground .dt-tiger-emerge{position:absolute;left:66%;top:62%;width:72%;aspect-ratio:1;transform:translate(-50%,-50%);perspective:none;overflow:visible;z-index:1}
.dt-tiger-foreground .dt-tiger-character{display:block;position:absolute;inset:0;width:100%;height:100%;max-width:none;max-height:none;object-fit:contain;clip-path:none!important;-webkit-clip-path:none!important;visibility:visible;opacity:1;z-index:3;transform-origin:center;will-change:transform;filter:drop-shadow(0 0 9px #ffad35);animation:dtTigerVisibleVictory 4.5s ease-in-out both}
.dt-tiger-foreground .dt-tiger-portal{z-index:0}
.dt-tiger-foreground .dt-tiger-vortex,.dt-tiger-foreground .dt-tiger-wave{z-index:1}
.dt-tiger-foreground .dt-tiger-sparks{z-index:4}
@keyframes dtTigerVisibleVictory{0%{opacity:.85;transform:translate(0,10%) scale(.42)}18%{opacity:1;transform:translate(-14%,-9%) scale(.94)}36%{opacity:1;transform:translate(-15%,-15%) scale(1.06)}52%{opacity:1;transform:translate(-14%,-9%) scale(1)}72%{opacity:1;transform:translate(-15%,-13%) scale(1.06)}89%{opacity:1;transform:translate(-12%,-6%) scale(.94)}100%{opacity:1;transform:translate(-8%,0) scale(.78)}}
@media(prefers-reduced-motion:reduce){.dt-tiger-foreground .dt-tiger-character{animation:none!important;opacity:1;transform:translate(-12%,-8%) scale(.9)}}
/* Keep mobile demo rewards readable and animate the top beasts gently without expensive filters. */
@keyframes dtMobileProfitPop {
  0% { opacity:0; transform:translate3d(0,6px,0) scale(.9); }
  12% { opacity:1; transform:translate3d(0,-2px,0) scale(1); }
  72% { opacity:1; transform:translate3d(0,-10px,0) scale(1); }
  100% { opacity:0; transform:translate3d(0,-22px,0) scale(1); }
}
@keyframes dtMobileTopDragon {
  0%,100% { transform:translate3d(0,0,0) rotate(-1deg); }
  50% { transform:translate3d(1px,-6px,0) rotate(1.5deg); }
}
@keyframes dtMobileTopTiger {
  0%,100% { transform:translate3d(0,0,0) rotate(1deg); }
  50% { transform:translate3d(-1px,-6px,0) rotate(-1.5deg); }
}
@media (prefers-reduced-motion:reduce) {
  .dt-profit-bump { animation:none!important; opacity:1; transform:translateY(-4px); }
}
@media (pointer: coarse), (max-width: 600px) {
  .dt-demo-flight { animation-duration:1.68s; }
  .dt-profit-bump { animation:dtMobileProfitPop 4.2s linear both; will-change:transform,opacity; }
  .dt-photo .dt-combatant .dt-top-beast,
  .dt-photo .dt-combatant .dt-top-beast img { filter:none; }
  .dt-photo .dt-combatant .dt-top-beast img { will-change:transform; backface-visibility:hidden; }
  .dt-photo .dt-combatant .dt-top-dragon img { animation:dtMobileTopDragon 8s ease-in-out infinite; }
  .dt-photo .dt-combatant .dt-top-tiger img { animation:dtMobileTopTiger 8.5s ease-in-out infinite; }
  .dt-photo .dt-tiger-vortex, .dt-photo .dt-dragon-vortex,
  .dt-photo .dt-tiger-wave, .dt-photo .dt-dragon-wave,
  .dt-photo .dt-tiger-portal, .dt-photo .dt-dragon-portal,
  .dt-photo .dt-energy { display: none; }
  .dt-photo .dt-dragon-character, .dt-photo .dt-tiger-foreground .dt-tiger-character { filter: none; }
  .dt-photo .dt-panel[data-winner="true"] {
    animation: none;
    box-shadow: inset 0 0 0 2px var(--dt-aura);
  }
}
@media (orientation: portrait) and (max-width: 600px) {
  .dt-screen {
    box-sizing: border-box;
    height: 100dvh;
    padding: env(safe-area-inset-top) env(safe-area-inset-right) env(safe-area-inset-bottom) env(safe-area-inset-left);
  }
  .dt-board.dt-photo { height: 100%; aspect-ratio: auto; container-type: size; }
  .dt-photo .dt-demo-flight {
    left: var(--dt-sx);
    top: var(--dt-sy);
    width: 10%;
    max-width: 42px;
    animation: dtMobileFlight 1.68s cubic-bezier(.18,.62,.32,1) both;
    filter: none;
  }
  @keyframes dtMobileFlight {
    0% { left: var(--dt-sx); top: var(--dt-sy); opacity: .9; transform: translate(-50%, -50%) rotate(-25deg) scale(.65); }
    42% { left: var(--dt-mx); top: var(--dt-my); opacity: 1; transform: translate(-50%, -50%) rotate(145deg) scale(1.15); }
    100% { left: var(--dt-ex); top: var(--dt-ey); opacity: 1; transform: translate(-50%, -50%) rotate(var(--dt-chip-rot)) scale(.95); }
  }
  .dt-photo .dt-demo-pile-chip { width: 20%; max-width: 39px; filter: none; }
  .dt-photo .dt-tiger-sparks, .dt-photo .dt-dragon-sparks { display: none; }
  .dt-photo .dt-tiger-foreground .dt-tiger-emerge { width: 86%; }
  .dt-photo .dt-tiger-foreground .dt-tiger-character { filter: drop-shadow(0 0 5px #ffbb4a); }
  .dt-photo .dt-rules[open] { top: auto; bottom: 15%; max-height: 42%; overflow-y: auto; }
  .dt-photo .dt-bottom { grid-template-rows: minmax(0, 1fr); }
  .dt-photo .dt-bottom .dt-svg-btn { height: 100%; min-height: 0; }
  .dt-photo .dt-bottom .dt-svg { height: 100%; object-fit: contain; }
  .dt-photo .dt-card { width: min(15cqw, 8.7cqh); }
  .dt-photo .dt-toolbar {
    top: 93%;
    bottom: 0.6%;
    height: auto;
    grid-template-rows: minmax(0, 1fr);
  }
  .dt-photo .dt-toolbar .dt-svg-btn { min-height: 0; max-width: 100%; }
}
`}</style><div ref={boardRef} className={'dt-board'+(photoReady?' dt-photo':'')}>
 <img className="dt-reference-image" src="/assets/dragon-tiger-background-mobile.svg" alt="" aria-hidden="true" onLoad={()=>setPhotoReady(true)} onError={()=>setPhotoReady(false)} draggable={false}/>
 {!photoReady && <svg className="dt-art" viewBox="0 0 450 850" preserveAspectRatio="none" aria-hidden="true">
 <defs>
 <radialGradient id="dt-moon"><stop stopColor="#fff"/><stop offset=".7" stopColor="#dceeff"/><stop offset="1" stopColor="#8dc8ff"/></radialGradient>
 <radialGradient id="dt-halo"><stop stopColor="#71baff" stopOpacity=".8"/><stop offset="1" stopColor="#1472ff" stopOpacity="0"/></radialGradient>
 <linearGradient id="dt-water" x2="0" y2="1"><stop stopColor="#233f9f"/><stop offset="1" stopColor="#03091c"/></linearGradient>
 <linearGradient id="dt-cloud" x2="0" y2="1"><stop stopColor="#244a92"/><stop offset="1" stopColor="#07102b"/></linearGradient>
 <linearGradient id="dt-post"><stop stopColor="#5b142e"/><stop offset=".5" stopColor="#c74c32"/><stop offset="1" stopColor="#48152a"/></linearGradient>
 </defs>
 <circle cx="98" cy="65" r="57" fill="url(#dt-halo)"/><circle cx="98" cy="65" r="27" fill="url(#dt-moon)"/>
 <g fill="#8eb5df" opacity=".32"><ellipse cx="90" cy="56" rx="9" ry="6"/><ellipse cx="109" cy="71" rx="6" ry="9"/><ellipse cx="83" cy="74" rx="7" ry="4"/></g>
 {Array.from({length:35},(_,i)=><circle key={i} cx={(i*83+27)%450} cy={(i*29+9)%145} r={i%4===0?1.2:.65} fill="#c6e7ff" opacity={.25+(i%5)*.13}/>)}
 <g fill="url(#dt-cloud)" opacity=".92"><path d="M0 15Q35 6 54 24Q77 12 90 31Q52 29 42 39Q20 25 0 33ZM150 8Q185 0 211 19Q240 2 266 21Q295 4 320 17Q363 4 391 28Q432 17 450 36V0H150Z"/><path d="M450 54Q419 29 395 49Q360 36 348 63Q310 51 279 80Q336 66 370 86Q405 71 450 92ZM0 102Q20 80 43 99Q72 83 88 111Q47 99 27 122L0 118Z"/></g>
 <rect x="8" y="204" width="13" height="600" rx="3" fill="url(#dt-post)" stroke="#de7b40"/><rect x="429" y="204" width="13" height="600" rx="3" fill="url(#dt-post)" stroke="#de7b40"/>
 <g fill="#ffb836" stroke="#ffe293"><rect x="3" y="208" width="22" height="33" rx="6"/><rect x="425" y="208" width="22" height="33" rx="6"/></g><g fill="#d12c3b"><path d="M12 241l-4 21h8z"/><path d="M435 241l-4 21h8z"/></g>
 <path d="M22 741L75 684 120 726 168 677 224 737 280 690 330 734 383 679 428 735V817H22Z" fill="#241a59"/>
 <path d="M22 760L65 719 112 762 163 738 209 772 270 732 318 765 378 712 428 757V817H22Z" fill="#112c5d"/>
 <rect x="22" y="771" width="406" height="45" fill="url(#dt-water)"/>
 {Array.from({length:19},(_,i)=><path key={i} d={'M'+(37+(i*53)%325)+' '+(773+i*2)+'h'+(14+i%4*15)} stroke={i%4===0?'#f59a91':'#5c94fa'} strokeWidth=".8" opacity=".6"/>)}
 {[65,384].map((x,i)=><g key={x} transform={'translate('+x+' '+(i?700:715)+')'}><path d="M-22 49H22V10H-22Z" fill="#49213e" stroke="#e5a154"/><path d="M-30 14L0-2 30 14H-30ZM-25 0L0-17 25 0Z" fill="#172c69" stroke="#e5914b" strokeWidth="2"/>{[-14,0,14].map(v=><rect key={v} x={v-3} y="22" width="6" height="13" rx="1" fill="#ffbf65"/>)}</g>)}
 {[30,420].map((x,i)=><g key={x} transform={'translate('+x+' 775) scale('+(i?-1:1)+' 1)'}><path d="M0 35Q8 1 30-22M9 10L-2-17M17-4L48-9" stroke="#743651" strokeWidth="4" fill="none"/>{Array.from({length:18},(_,j)=><circle key={j} cx={(j*13)%46-6} cy={-25+(j*17)%37} r={3+j%5} fill={j%3===0?'#f99ac8':j%3===1?'#df4da0':'#a9489c'} opacity=".85"/>)}</g>)}
 </svg>}
 <header className="dt-topbar"><button className="dt-svg-btn" aria-label="Return to lobby" onClick={onLobby}><Art name="menu"/></button><div className="dt-brand">DRAGON TIGER<span className="dt-demo-label">FREE PRACTICE · DEMO AVATARS</span></div><button className="dt-svg-btn" aria-label={musicEnabled?'Turn music off':'Turn music on'} onClick={onToggleMusic}><Art name="settings"/></button></header>
 <div className="dt-arena">
 {!photoReady && <svg className="dt-roof" viewBox="0 0 450 90" preserveAspectRatio="none" aria-hidden="true"><path d="M0 48Q106 53 225 3Q344 53 450 48V82H0Z" fill="#172f8a" stroke="#eaa84a" strokeWidth="4"/>{Array.from({length:27},(_,i)=><circle key={i} cx={9+i*16.6} cy="75" r="8" fill="#25459e" stroke="#5075ca" strokeWidth="2"/>)}<path d="M137 45Q225 14 313 45L303 66Q225 52 147 66Z" fill="#742b43" stroke="#f3ad4a" strokeWidth="3"/><path d="M0 85H450" stroke="#e69c47" strokeWidth="5"/></svg>}
 {sides.map((side,i)=><div key={side} className={'dt-combatant dt-panel-'+side.toLowerCase()} data-winner={phase==='result'&&winner===side} style={{gridColumn:i===0?1:3,gridRow:1}}>{topBeast(side)}<div className="dt-card" key={visible?'face':'back'} data-face={visible} data-red={visible&&!!cards&&['♥','♦'].includes(cards[i].suit)} data-winning={phase==='result'&&winner===side} aria-label={visible&&cards?side+' card '+cards[i].rank+cards[i].suit:side+' face-down card'}>{visible&&cards?(cards[i].rank===10&&cards[i].suit==='♦'&&phase==='result'&&winner===side?<Art name="card-10-diamonds" className="dt-card-art"/>:cards[i].rank===9&&cards[i].suit==='♥'?<Art name="card-9-hearts" className="dt-card-art"/>:<><small>{['A','2','3','4','5','6','7','8','9','10','J','Q','K'][cards[i].rank-1]}</small>{cards[i].suit}</>):'◆'}</div></div>)}
 <span className="dt-vs" style={{gridColumn:2,gridRow:1}}><Art name="vs"/></span></div>
 {introSide&&introAnchor&&<div className="dt-top-victory-intro" style={introAnchor} key={'intro-'+round+'-'+introSide} aria-hidden="true"><img src={'/assets/top-'+introSide.toLowerCase()+'.svg'} alt="" draggable={false}/></div>}
 <div className="dt-strip" aria-live="polite">{phase==='choose'?'Choose a side · '+seconds+'s':phase==='deal'?'Dealing cards…':phase==='reveal'?'Showdown…':winner+' wins!'}</div>
 <div className="dt-history" aria-label="Last 20 rounds">{history.length?history.slice(0,12).map((side,i)=><span className="dt-result-chip" key={i} data-side={side} title={side}><Art name={badges[side]}/></span>):<span className="dt-history-label">No rounds yet</span>}<button className="dt-svg-btn" onClick={()=>toggleInfo('history')} aria-label="View round history"><Art name="history"/></button></div>
 <div className="dt-choices">{(['Tie','Dragon','Tiger'] as const).map(side=><button key={side} type="button" className={'dt-choice dt-panel dt-panel-'+side.toLowerCase()} data-phase={phase} data-winner={phase==='result'&&winner===side} data-loser={phase==='result'&&winner!==side} disabled={phase!=='choose'} aria-pressed={choice===side} onClick={()=>choose(side)}>
 <span className="dt-choice-count" aria-label={'Demo chip points '+(demo.round===round?demo.totals[side]:0)}><span><span className="dt-demo-count-label">DEMO</span>{(demo.round===round?demo.totals[side]:0).toLocaleString('en-IN')}</span></span><span className="dt-choice-middle">{side!=='Tie'&&actor(side,true)}<span className="dt-choice-name">{side}</span><span className="dt-choice-sub" aria-label={'Reference ratio '+(side==='Tie'?'1:9':'1:2')}>{side==='Tie'?'1:9':'1:2'}</span></span><span className="dt-choice-foot" aria-hidden="true">{choice===side?1:0}</span>{choice===side&&<Art name={'chip-'+marker} className="dt-marker"/>}<span className="dt-demo-pile" aria-hidden="true">{demo.round===round&&demo.landed[side].map(chip=><span className="dt-demo-pile-chip" key={chip.id} style={{left:chip.x+'%',top:chip.y+'%','--dt-chip-rot':chip.rotation+'deg'} as CSSProperties}><Art name={'chip-'+chip.value}/></span>)}</span></button>)}
 {dragonVictory&&<div className="dt-dragon-emerge" key={'dragon-'+round} aria-hidden="true">
 <span className="dt-dragon-portal"/><span className="dt-dragon-vortex"/><span className="dt-dragon-wave"/>
 <span className="dt-dragon-sparks">{Array.from({length:22},(_,j)=><i key={j} style={{'--dt-angle':(j*360/22)+'deg','--dt-reach':(45+(j%5)*16)+'px','--dt-delay':(j%9)*.12+'s'} as CSSProperties}/>)}</span>
 <img className="dt-dragon-character" src="/assets/dragon-tiger/dragon-emerge.svg" alt="" draggable={false}/>
 </div>}</div>
 {tigerVictory&&<div className="dt-tiger-foreground" aria-hidden="true"><div className="dt-tiger-emerge" style={tigerAnchor} key={'tiger-'+round}>
 <span className="dt-tiger-portal"/><span className="dt-tiger-vortex"/><span className="dt-tiger-wave"/>
 <span className="dt-tiger-sparks">{Array.from({length:22},(_,j)=><i key={j} style={{'--dt-angle':(j*360/22)+'deg','--dt-reach':(45+(j%5)*16)+'px','--dt-delay':(j%9)*.12+'s'} as CSSProperties}/>)}</span>
 <img className="dt-tiger-character" src={tigerSource} alt="" draggable={false} loading="eager" onError={()=>setTigerSource(src=>src==='/assets/tiger-emerge.webp'?'/assets/dragon-tiger/tiger-emerge.svg':sideIcon.Tiger)}/>
 </div></div>}
 <div className="dt-profiles" aria-label="Demo players">{players.slice(0,TABLE_AVATAR_COUNT).map(player=><span className={'dt-profile'+(arrivingPlayers.includes(player.id)?' dt-profile-enter':'')} key={player.id}><Art name={'avatar-'+player.avatar}/><small>Player {player.id}</small>{profitBumps[player.id]&&<b className="dt-profit-bump">+₹{profitBumps[player.id].toLocaleString('en-IN')}</b>}</span>)}</div>
 <div className={'dt-demo-flight-layer'+(info==='avatars'?' dt-demo-flight-front':'')} aria-hidden="true">{demo.round===round&&demo.flying.map(chip=><span className="dt-demo-flight" key={chip.id} style={{'--dt-sx':chip.sx+'%','--dt-sy':chip.sy+'%','--dt-dx':(chip.ex-chip.sx)+'cqw','--dt-dy':(chip.ey-chip.sy)+'cqh','--dt-fx':((chip.ex-chip.sx)*.5)+'cqw','--dt-fy':((chip.ey-chip.sy)*.5+5)+'cqh','--dt-ex':chip.ex+'%','--dt-ey':chip.ey+'%','--dt-mx':((chip.sx+chip.ex)/2)+'%','--dt-my':(Math.min(chip.sy,chip.ey)-5)+'%','--dt-chip-rot':chip.rotation+'deg'} as CSSProperties}><Art name={'chip-'+chip.value}/></span>)}</div>
 <div className="dt-period">Round <strong>{round}</strong> · {phase==='result'?(choice?choice===winner?'Correct prediction!':'Try another round.':'No prediction this round.'):choice?'Selected: '+choice:'Pick Dragon, Tiger or Tie.'}</div>
 <div className="dt-landscape-space"/>
 <footer className="dt-bottom"><button className="dt-svg-btn" onClick={()=>toggleInfo('help')} aria-label="Jackpot artwork information"><Art name="jackpot"/></button><button className="dt-svg-btn" onClick={()=>toggleInfo('help')} aria-label="Practice help"><Art name="chat"/></button><span className="dt-score">Score: {score}</span><button className="dt-svg-btn" onClick={()=>{throwDemoChips();setPlayerTab('online');setInfo('avatars');}} aria-label="Show demo players"><Art name="players"/></button><button className="dt-svg-btn" onClick={onToggleMusic} aria-label={musicEnabled?'Turn music off':'Turn music on'}><Art name="settings"/></button></footer>
 <div className="dt-toolbar" aria-label="Decorative prediction markers">{[1,5,10,20].map(value=><button className="dt-svg-btn" key={value} type="button" aria-label={'Choose marker '+value+' (visual only)'} aria-pressed={marker===value} onClick={()=>setMarker(value)}><Art name={'chip-'+value}/></button>)}<button className="dt-svg-btn" type="button" disabled={phase!=='choose'||!previous} aria-label="Repeat previous free prediction" onClick={()=>previous&&choose(previous)}><Art name="rebet"/></button></div>
 {info==='avatars'?<section className="dt-player-modal" aria-label="Demo players"><button className="dt-player-close" aria-label="Close players" onClick={()=>setInfo(null)}>×</button><div className="dt-player-modal-tabs"><button aria-pressed={playerTab==='online'} onClick={()=>setPlayerTab('online')}>👥 Online</button><button aria-pressed={playerTab==='winner'} onClick={()=>setPlayerTab('winner')}>🏆 Winner</button></div><div className="dt-player-list">{(playerTab==='winner'?[...players].filter(player=>(profits[player.id]||0)>0).sort((a,b)=>(profits[b.id]||0)-(profits[a.id]||0)):players.slice(TABLE_AVATAR_COUNT)).map(player=><div className="dt-player-row" data-player-id={player.id} data-side={demoPlayerSide(player.id-1,round)} key={player.id}><Art name={'avatar-'+player.avatar}/><span className="dt-player-name">Player {player.id}</span><b className="dt-player-amount">{playerTab==='winner'?'₹ '+(profits[player.id]||0).toLocaleString('en-IN')+' DEMO':'Playing'}</b></div>)}{playerTab==='winner'&&!players.some(player=>(profits[player.id]||0)>0)&&<p>Winner amounts appear after a round. Demo only.</p>}</div></section>:info&&<div className="dt-info" role="status"><button aria-label="Close information" onClick={()=>setInfo(null)}>×</button>{info==='history'?(history.length?'Recent results: '+history.join(' · '):'No completed rounds yet.'):'Free practice only. Chips and displayed amounts are demo values, not money.'}</div>}
 <details className="dt-rules"><summary>Game rules</summary><p>Two different cards are drawn uniformly from a fresh 52-card deck each round. Ace is low, King is high. Higher rank wins; equal ranks tie. Suits do not matter. Predictions are free and award one score point when correct.</p></details>
 </div></main>;
}

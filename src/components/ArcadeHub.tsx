import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { ArrowLeft, ArrowDownToLine, ArrowUpToLine, ChevronRight, CircleHelp, Gift, Globe, Headphones, Home, Info, Plus, RefreshCw, Share2, User, Wallet, Copy, Coins, Trophy, History } from 'lucide-react';
import App from '../App';
import { ASSETS, DEFAULT_BALANCE } from '../game/constants';
import { loadPersistedState, savePersistedState } from '../game/engine';
import './arcadeHub.css';

type Page = 'home'|'promotion'|'withdraw'|'support'|'profile'|'invite'|'novice'|'daily'|'deposit'|'account'|'history'|'about'|'language'|'game';
type Entry = { date:string; label:string; amount:number };
type Data = { days:string[]; practice:number; tutorial:boolean; claimed:boolean; points:number; history:Entry[]; language:string };
const KEY='tiger-hub-v1';
const amounts=[100,1000,2000,5000,10000,20000,50000,100000,200000];
const daily=[10,30,20,20,20,20,50];
const initial:Data={days:[],practice:0,tutorial:false,claimed:false,points:0,history:[],language:'English'};
function load():Data {try {const raw=JSON.parse(localStorage.getItem(KEY)||'null');return raw?{...initial,...raw}:initial;}catch{return initial;}}
function save(data:Data){try{localStorage.setItem(KEY,JSON.stringify(data));}catch{/* private browsing */}}
function today(){const d=new Date();return [d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-');}
function fmt(n:number){return n.toLocaleString('en-IN',{minimumFractionDigits:2,maximumFractionDigits:2});}
const titles:Partial<Record<Page,string>>={promotion:'Promotion',withdraw:'Withdrawals · Demo',support:'Customer Service',profile:'Information',invite:'Invite',novice:'Novice task',daily:'Daily bonus',deposit:'Demo credits',account:'Demo withdrawal account',history:'Demo history',about:'About',language:'Language'};
const faq=[
 ['How can I withdraw funds?','This is a practice arcade. Credits have no cash value and cannot be withdrawn.'],
 ['Is this platform worth trusting?','Tiger Spin is a scripted practice game, not a real-money service. Never enter bank or payment credentials.'],
 ['What if I have a problem with my deposit?','There are no paid deposits. Free demo credits are available from the Demo credits page.'],
 ['Why is the game loading slowly or not opening?','Try refreshing the page or switching off full effects in game settings.'],
 ['What if the withdrawal fails?','No real transfers occur. The withdrawal screen is a local demonstration only.'],
];
function Banner({title,desc,icon,action}:{title:string;desc:string;icon:ReactNode;action?:()=>void}){
 return <button type="button" className="ah-banner" onClick={action} disabled={!action}><span><strong>{title}</strong><small>{desc}</small></span><i>{icon}</i></button>;
}
const gameGroups = [
 {provider:'PG', games:[['Fortune Tiger','fortune-tiger',true],['Fortune Ox','fortune-ox',true],['Fortune Rabbit','fortune-rabbit',true],['Lucky Piggy','lucky-piggy',true],['Candy Burst','candy-burst',true],['Fortune Mouse','fortune-mouse',true],['Ganesha Fortune','ganesha-fortune',false],['Hip HopPanda','hip-hoppanda',false]]},
 {provider:'JILI', games:[['Fortune Pig','fortune-pig',false]]},
 {provider:'PP', games:[['Spaceman','spaceman',false]]},
 {provider:'JDB', games:[['Formosa Bear','formosa-bear',true],['Olympian Temple','olympian-temple',false]]},
] as const;
type GameLaunch = {name:string;slug:string};
const loadingArt: Record<string,{file:string|null;color:string}> = {
 'fortune-tiger':{file:'fortune-tiger.png',color:'#ff9d20'},
 'fortune-ox':{file:'fortune-ox.png',color:'#ffcf38'},
 'fortune-rabbit':{file:'fortune-rabbit.png',color:'#ff6da9'},
 'lucky-piggy':{file:'lucky-piggy.png',color:'#ad65ff'},
 'candy-burst':{file:null,color:'#f14cf1'},
 'fortune-mouse':{file:'fortune-mouse.png',color:'#ffe45f'},
 'ganesha-fortune':{file:'ganesha-fortune.png',color:'#f7b86b'},
 'hip-hoppanda':{file:'hip-hoppanda-2.png',color:'#7959ff'},
 'fortune-pig':{file:null,color:'#ff355c'},
 'spaceman':{file:'spaceman.png',color:'#24dcff'},
 'formosa-bear':{file:null,color:'#485fff'},
 'olympian-temple':{file:'zeus.png',color:'#48aaff'},
};
const loadingDuration = 4000;
type PreparedArt = {src:string;ratio:number;image:HTMLImageElement};
type PreparedLaunch = GameLaunch & {art:PreparedArt};
const readyLoadingArt = new Map<string,PreparedArt>();
const loadingRequests = new Map<string,Promise<PreparedArt>>();
const loadingImages = new Map<string,HTMLImageElement>();
function prepareLoadingArt(slug:string, urgent=false):Promise<PreparedArt>{
 const ready=readyLoadingArt.get(slug);
 if(ready)return Promise.resolve(ready);
 const existing=loadingRequests.get(slug);
 if(existing){if(urgent){const image=loadingImages.get(slug);if(image)image.fetchPriority='high';}return existing;}
 const original=loadingArt[slug]?.file;
 const candidates=['/game-loading/'+slug+'.webp',...(original?['/assets/icons/game%20loding/'+original]:[]),'/assets/icons/game%20logo/'+slug+'.png'];
 const request=(async()=>{
  for(const src of candidates){
   const image=new Image();
   image.fetchPriority=urgent?'high':'low';
   image.decoding='async';
   loadingImages.set(slug,image);
   try{
    await new Promise<void>((resolve,reject)=>{image.onload=()=>resolve();image.onerror=()=>reject(new Error('Artwork unavailable'));image.src=src;});
    if(typeof image.decode==='function')await image.decode();
    if(!image.naturalWidth||!image.naturalHeight)continue;
    const result={src,ratio:image.naturalWidth/image.naturalHeight,image};
    readyLoadingArt.set(slug,result);
    return result;
   }catch{/* Try the next existing artwork. */}
  }
  throw new Error('Loading artwork unavailable');
 })();
 loadingRequests.set(slug,request);
 const cleanup=()=>{loadingRequests.delete(slug);loadingImages.delete(slug);};
 void request.then(cleanup,cleanup);
 return request;
}
function GameLoading({game,onDone}:{game:PreparedLaunch;onDone:()=>void}){
 const art=loadingArt[game.slug];
 const logo='/assets/icons/game%20logo/'+game.slug+'.png';
 const [src,setSrc]=useState(game.art.src);
 const [progress,setProgress]=useState(0);
 const [artRatio,setArtRatio]=useState(game.art.ratio);
 useEffect(()=>{
  let frame=0;
  const started=performance.now();
  const tick=(now:number)=>{
   const percent=Math.min(100,(now-started)/loadingDuration*100);
   setProgress(percent);
   if(percent<100)frame=requestAnimationFrame(tick);
  };
  frame=requestAnimationFrame(tick);
  const timer=window.setTimeout(onDone,loadingDuration);
  return ()=>{cancelAnimationFrame(frame);window.clearTimeout(timer);};
 },[onDone]);
 return <div className="ah-loading-frame"><div className="ah-loading-stage">
  <style>{`
   .ah-loading-frame{width:100%;height:100dvh;display:flex;justify-content:center;background:#160908}
   .ah-loading-stage{width:100%;max-width:540px;height:100%;display:flex;align-items:center;justify-content:center;overflow:hidden;background:#160908;color:#fff;box-sizing:border-box;padding-bottom:env(safe-area-inset-bottom)}
   .ah-loading-visual{position:relative;max-width:100%;display:flex;flex-direction:column;align-items:stretch;flex:none}
   .ah-loading-image{display:block;width:100%;height:auto;object-fit:contain}
   .ah-loading-bottom{width:100%;box-sizing:border-box;padding:14px 0 6px;text-align:center;font-family:system-ui,sans-serif}
   .ah-loading-track{width:100%;box-sizing:border-box;height:9px;border-radius:99px;background:#ffffff33;border:1px solid #ffffff44;overflow:hidden}
   .ah-loading-fill{height:100%;width:100%;transform-origin:left;border-radius:99px;will-change:transform}
   .ah-loading-caption{font-size:13px;font-weight:600;margin:9px 0 4px}
   .ah-loading-note{font-size:11px;color:#e4e4e4}
  `}</style>
  <div className="ah-loading-visual" style={{width:'min(100%, calc((100dvh - 80px - env(safe-area-inset-bottom, 0px)) * '+artRatio+'))'}}>
  <img className="ah-loading-image" src={src} loading="eager" decoding="sync" fetchPriority="high" alt={game.name+' loading artwork'} onLoad={e=>{const {naturalWidth,naturalHeight}=e.currentTarget;if(naturalWidth&&naturalHeight)setArtRatio(naturalWidth/naturalHeight);}} onError={()=>{if(src!==logo)setSrc(logo);}}/>
  <div className="ah-loading-bottom"><div className="ah-loading-track" role="progressbar" aria-label={'Opening '+game.name+' demo'} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.floor(progress)}><div className="ah-loading-fill" style={{background:art?.color||'#f2b830',boxShadow:'0 0 10px '+(art?.color||'#f2b830'),transform:'scaleX('+progress/100+')'}}/></div><p className="ah-loading-caption">Loading… {Math.floor(progress)}%</p><p className="ah-loading-note">Opening Tiger Spin demo · No real money</p></div>
  </div>
 </div></div>;
}

const lobbyCardCSS = `
.ah-lobby-grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:clamp(8px,3.6vw,16px)}
.ah-lobby-grid .ah-lobby-card{position:relative;aspect-ratio:186/250;min-width:0;min-height:0;display:block;overflow:hidden;border-radius:11px;background:linear-gradient(#650b17,#d08212);border:0;padding:0;text-align:center;color:#fff}
.ah-lobby-card img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;display:block}
.ah-lobby-label{position:absolute;bottom:0;left:0;right:0;padding:5% 3%;font-size:clamp(11px,3.4vw,18px);line-height:1.22;text-shadow:0 1px 4px #000b;display:flex;flex-direction:column;gap:4px;min-height:26%;justify-content:flex-end}
.ah-lobby-label small{font-size:.72em}
.ah-lobby-card:active{transform:scale(.97)}
.ah-lobby-card.ah-lobby-missing .ah-lobby-label{background:linear-gradient(transparent,#32100ad9)}
.ah-lobby-demo-label{font-size:11px;line-height:1.4;color:#f6d9a2;margin:0 0 8px}
`;
function LobbyCard({name,slug,baked,provider,onPlay}:{name:string;slug:string;baked:boolean;provider:string;onPlay:()=>void}){
 const [missing,setMissing]=useState(false);
 return <button type="button" className={'ah-lobby-card'+(missing?' ah-lobby-missing':'')} aria-label={name+' — opens Tiger Spin demo'} onClick={onPlay}>
 {!missing&&<img src={'/assets/icons/game%20logo/'+slug+'.png'} alt="" loading="lazy" onError={()=>setMissing(true)}/>}
 {(!baked||missing)&&<span className="ah-lobby-label">{name}<small>{provider}</small></span>}
 </button>;
}
function LobbyGames({onPlay}:{onPlay:(game:GameLaunch)=>void}){
 return <><style>{lobbyCardCSS}</style>
 <p className="ah-lobby-demo-label">All cards launch the same free Tiger Spin demo.</p>
 <div className="ah-lobby-grid">{gameGroups.flatMap(group=>group.games.map(([name,slug,baked])=><LobbyCard key={slug} name={name} slug={slug} baked={baked} provider={group.provider} onPlay={()=>onPlay({name,slug})}/>))}</div></>;
}

export default function ArcadeHub(){
 const [page,setPage]=useState<Page>('home');
 const [launch,setLaunch]=useState<PreparedLaunch|null>(null);
 const [preparing,setPreparing]=useState<string|null>(null);
 const launchTicket=useRef(0);
 const pendingLaunch=useRef(false);
 const [trail,setTrail]=useState<Page[]>([]);
 const [data,setData]=useState(load);
 const [balance,setBalance]=useState(()=>loadPersistedState().balance);
 const [amount,setAmount]=useState('100');
 const [message,setMessage]=useState('');
 const [faqOpen,setFaqOpen]=useState<number|null>(null);
 const update=useCallback((fn:(d:Data)=>Data)=>setData(old=>{const next=fn(old);save(next);return next;}),[]);
 const onPracticeComplete=useCallback(()=>update(d=>({...d,practice:d.practice+1})),[update]);
 useEffect(()=>{
  if(page!=='home')return;
  for(const group of gameGroups)for(const [,slug] of group.games)void prepareLoadingArt(slug).catch(()=>{});
 },[page]);
 useEffect(()=>()=>{launchTicket.current++;pendingLaunch.current=false;},[]);
 const cancelPreparation=()=>{launchTicket.current++;pendingLaunch.current=false;setPreparing(null);};
 const startLaunch=(game:GameLaunch)=>{
  if(pendingLaunch.current)return;
  const ready=readyLoadingArt.get(game.slug);
  if(ready){setMessage('');setLaunch({...game,art:ready});return;}
  const ticket=++launchTicket.current;
  pendingLaunch.current=true;setPreparing(game.name);setMessage('');
  void prepareLoadingArt(game.slug,true).then(art=>{
   if(ticket!==launchTicket.current)return;
   pendingLaunch.current=false;setPreparing(null);setLaunch({...game,art});
  },()=>{
   if(ticket!==launchTicket.current)return;
   pendingLaunch.current=false;setPreparing(null);setMessage('Game artwork could not load. Please try again.');
  });
 };
 const navigate=(next:Page)=>{cancelPreparation();setTrail(t=>[...t,page]);setMessage('');setPage(next);};
 const finishLaunch=useCallback(()=>{setLaunch(null);setTrail(t=>[...t,'home']);setMessage('');setPage('game');},[]);
 const tab=(next:Page)=>{cancelPreparation();setTrail([]);setMessage('');setPage(next);};
 const back=()=>{cancelPreparation();setMessage('');setPage(trail.at(-1)||'home');setTrail(t=>t.slice(0,-1));};
 const exitGame=()=>{setBalance(loadPersistedState().balance);back();};
 const claimDaily=()=>{const date=today();update(d=>{if(d.days.includes(date)||d.days.length>=daily.length)return d;const value=daily[d.days.length];return {...d,days:[...d.days,date],points:d.points+value,history:[{date,label:'Daily demo points',amount:value},...d.history]};});};
 const addCredits=()=>{const current=loadPersistedState();const next={...current,balance:current.balance+500};savePersistedState(next);setBalance(next.balance);update(d=>({...d,history:[{date:today(),label:'Free demo credits',amount:500},...d.history]}));setMessage('500 free practice credits added.');};
 const resetCredits=()=>{const current=loadPersistedState();savePersistedState({...current,balance:DEFAULT_BALANCE});setBalance(DEFAULT_BALANCE);setMessage('Practice balance reset.');};
 const link=typeof window!=='undefined'?window.location.origin+window.location.pathname:'';
 const copy=async()=>{try{await navigator.clipboard.writeText(link);setMessage('Arcade link copied.');}catch{setMessage('Copy the link manually.');}};
 const share=async()=>{try{if(navigator.share){await navigator.share({title:'Tiger Spin demo arcade',url:link});}else await copy();}catch{/* cancelled */}};
 const claimNovice=()=>update(d=>{if(d.claimed||!d.tutorial||d.practice<1)return d;return {...d,claimed:true,points:d.points+500,history:[{date:today(),label:'Tutorial demo points',amount:500},...d.history]};});
 if(launch)return <GameLoading key={launch.slug} game={launch} onDone={finishLaunch}/>;
 if(page==='game')return <App onLobby={exitGame} onPracticeComplete={onPracticeComplete}/>;
 const nav=[{page:'home' as const,label:'Arcade',icon:Home},{page:'promotion' as const,label:'Promotion',icon:Gift},{page:'withdraw' as const,label:'Withdrawals',icon:Wallet},{page:'support' as const,label:'Support',icon:Headphones},{page:'profile' as const,label:'Information',icon:User}];
 const primary=nav.some(n=>n.page===page);
 const promotions=[{page:'invite' as const,title:'INVITE FRIENDS',desc:'Share the free demo arcade',icon:<Share2/>},{page:'novice' as const,title:'NOVICE REWARD',desc:'Complete the practice tutorial · 500 demo points',icon:<Trophy/>},{page:'daily' as const,title:'DAILY BONUS',desc:'Optional check-in · virtual points only',icon:<Coins/>}];
 return <div className="ah-frame">
 <div className="ah-shell">
 {page==='home'?<header className="ah-profiletop"><span className="ah-avatar"><img src={ASSETS.topTiger} alt=""/></span><div><b>Tiger Player</b><small>Practice account</small></div><button className="ah-balance" onClick={()=>navigate('deposit')}><Coins size={18}/>{fmt(balance)}<Plus size={20}/></button></header>:<header className="ah-header">{page!=='promotion'&&page!=='profile'&&<button aria-label="Back" onClick={back}><ArrowLeft/></button>}<h1>{titles[page]}</h1>{page==='withdraw'&&<button aria-label="History" onClick={()=>navigate('history')}><History/></button>}</header>}
 <div className="ah-notice">DEMO ONLY · No real money, deposits or cash withdrawals</div>
 <main className="ah-content" key={page}>
 {page==='home'&&<><LobbyGames onPlay={startLaunch}/>{preparing&&<div role="status" style={{position:'fixed',bottom:'max(76px, calc(env(safe-area-inset-bottom) + 76px))',left:'50%',transform:'translateX(-50%)',background:'#3d140d',border:'1px solid #d5a34f',borderRadius:10,padding:'9px 14px',color:'#fff4d7',whiteSpace:'nowrap',fontSize:13,zIndex:10}}>Preparing {preparing}…</div>}</>}
 {page==='promotion'&&promotions.map(p=><Banner key={p.page} title={p.title} desc={p.desc} icon={p.icon} action={()=>navigate(p.page)}/>)}
 {page==='daily'&&<><Banner title="DAILY BONUS" desc="Optional daily check-in for virtual points" icon={<Coins/>}/><div className="ah-days">{daily.map((value,i)=>{const claimed=i<data.days.length;const available=i===data.days.length&&!data.days.includes(today());return <section className="ah-panel ah-day" key={i}><h3>DAY {i+1}</h3><Coins size={36}/><b>{value} pts</b><button className="ah-primary" disabled={!available} onClick={claimDaily}>{claimed?'Claimed':available?'CHECK IN':'Unavailable'}</button></section>;})}</div><p className="ah-muted">Missed days do not reset your progress. Points have no cash value.</p></>}
 {page==='novice'&&<><Banner title="NOVICE TASK" desc="Learn how the demo works · 500 virtual points" icon={<Trophy/>}/><section className="ah-panel"><h3>Tiger Spin tutorial</h3><p>Read the practice-mode guide.</p><p className="ah-muted">Outcomes are scripted for demonstration; credits cannot be cashed out.</p><button className="ah-primary" disabled={data.tutorial} onClick={()=>update(d=>({...d,tutorial:true}))}>{data.tutorial?'Completed':'Mark guide read'}</button></section><section className="ah-panel"><h3>Try one practice round</h3><progress value={Math.min(1,data.practice)} max={1}/><p>{Math.min(1,data.practice)}/1 complete</p><button className="ah-primary" onClick={()=>navigate('game')}>GO</button></section><button className="ah-primary ah-wide" disabled={data.claimed||!data.tutorial||data.practice<1} onClick={claimNovice}>{data.claimed?'Received':'Receive 500 demo points'}</button></>}
 {page==='invite'&&<><Banner title="INVITE FRIENDS" desc="Share the demo arcade" icon={<Share2/>}/><section className="ah-panel"><h3>My invitation</h3><p>No tracked registrations or referral payments in demo mode.</p></section><section className="ah-panel"><h3>My Rewards</h3><p className="ah-big">{data.points} virtual points</p><p className="ah-muted">Earned from optional check-in and tutorial. Not cash.</p></section><section className="ah-panel"><h3>Share to your social media</h3><button className="ah-primary" onClick={share}><Share2 size={18}/> Share link</button><div className="ah-copy"><input aria-label="Share link" readOnly value={link}/><button className="ah-primary" onClick={copy}><Copy size={16}/> Copy</button></div></section></>}
 {page==='withdraw'&&<><section className="ah-panel"><div className="ah-row"><div><strong className="ah-big">{fmt(balance)} credits</strong><p>Account balance</p></div><button aria-label="Refresh balance" onClick={()=>setBalance(loadPersistedState().balance)}><RefreshCw/></button></div><hr/><p>Withdrawable amount: <b>0.00</b></p></section><div className="ah-amounts">{amounts.map(n=><button key={n} className={amount===String(n)?'selected':''} onClick={()=>setAmount(String(n))}>{fmt(n)}</button>)}</div><input aria-label="Demo withdrawal amount" className="ah-input" inputMode="numeric" value={amount} onChange={e=>setAmount(e.target.value.replace(/[^0-9]/g,''))}/><button className="ah-primary ah-wide" disabled={!Number.isFinite(Number(amount))||Number(amount)<=0} onClick={()=>navigate('account')}>Preview withdrawal</button><p className="ah-muted">Preview only. No actual funds can be withdrawn.</p></>}
 {page==='account'&&<section className="ah-panel"><h3>Withdrawal amount: {fmt(Number(amount)||0)} demo credits</h3><p>This is an example form. No personal or banking information is collected.</p>{['Account Name','Bank Name','Account Number','IFSC','Phone number'].map((label,i)=><label className="ah-field" key={label}>{label}<input disabled value={['Demo Player','Example Bank','•••• 0000','DEMO0000000','••••••0000'][i]} readOnly/></label>)}<button className="ah-primary ah-wide" onClick={()=>{setMessage('Preview complete. No payment or transfer was made.');}}>Confirm preview</button></section>}
 {page==='deposit'&&<section className="ah-panel"><h3>Practice balance</h3><p className="ah-big">{fmt(balance)} credits</p><p>Free credits are for this local demo only.</p><button className="ah-primary ah-wide" onClick={addCredits}><Plus/> Add 500 free credits</button><button className="ah-outline ah-wide" onClick={resetCredits}>Reset demo balance</button></section>}
 {page==='history'&&<section className="ah-panel"><h3>Local activity</h3>{data.history.length?data.history.map((e,i)=><div className="ah-row ah-log" key={i}><span>{e.label}<small>{e.date}</small></span><b>+{e.amount}</b></div>):<p>No activity yet.</p>}</section>}
 {page==='support'&&<><Banner title="CUSTOMER SERVICE" desc="Demo help and frequently asked questions" icon={<Headphones/>}/><h2>Common problems</h2>{faq.map(([q,a],i)=><section key={q} className="ah-panel ah-faq"><button aria-expanded={faqOpen===i} onClick={()=>setFaqOpen(faqOpen===i?null:i)}>{q}<ChevronRight/></button>{faqOpen===i&&<p>{a}</p>}</section>)}</>}
 {page==='profile'&&<><section className="ah-panel"><div className="ah-row"><span className="ah-avatar"><img src={ASSETS.topTiger} alt=""/></span><div><h3>Tiger Player</h3><p>Practice account · {fmt(balance)} credits</p></div></div><div className="ah-shortcuts"><button onClick={()=>navigate('withdraw')}><ArrowUpToLine/>Withdrawals</button><button onClick={()=>navigate('deposit')}><ArrowDownToLine/>Demo credits</button></div></section><section className="ah-panel">{([{page:'invite',label:'Invite',icon:Share2},{page:'language',label:'Language',icon:Globe},{page:'history',label:'History',icon:History},{page:'about',label:'About',icon:Info}] as const).map(item=><button className="ah-menu" key={item.page} onClick={()=>navigate(item.page)}><item.icon/>{item.label}<ChevronRight/></button>)}</section></>}
 {page==='language'&&<section className="ah-panel"><h3>English</h3><p>English is the currently supported interface language.</p><p>हिंदी इंटरफ़ेस अभी उपलब्ध नहीं है।</p></section>}
 {page==='about'&&<section className="ah-panel"><h3><CircleHelp size={20}/> Tiger Spin Demo Arcade</h3><p>Free, scripted practice game. No real gambling, paid deposits, financial account collection, or cash prizes. Activity is stored on this device.</p></section>}
 {message&&<p className="ah-message" role="status">{message}</p>}
 </main>
 {primary&&<nav className="ah-nav" aria-label="Main navigation">{nav.map(n=><button key={n.page} aria-current={page===n.page?'page':undefined} onClick={()=>tab(n.page)}><n.icon/><span>{n.label}</span></button>)}</nav>}
 </div></div>;
}

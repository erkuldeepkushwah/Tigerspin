import { useCallback, useState, type ReactNode } from 'react';
import { ArrowLeft, ArrowDownToLine, ArrowUpToLine, ChevronRight, CircleHelp, Gift, Globe, Headphones, Home, Info, Plus, RefreshCw, Share2, User, Wallet, Copy, Coins, Trophy, History } from 'lucide-react';
import { characterPose, characterPreview } from '../game/characters';
import { ASSETS, DEFAULT_BALANCE, INITIAL_GRID, MOBILE_LAYOUT_MEDIA, SYMBOLS } from '../game/constants';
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
 {provider:'PG', games:[['Fortune Tiger','fortune-tiger',true],['Fortune Ox','fortune-ox',true],['Fortune Rabbit','fortune-rabbit',true],['Lucky Piggy','lucky-piggy',true],['Fortune Mouse','fortune-mouse',true],['Ganesha Fortune','ganesha-fortune',false],['Hip HopPanda','hip-hoppanda',false]]},
 {provider:'PP', games:[['Spaceman','spaceman',false]]},
 {provider:'JDB', games:[['Olympian Temple','olympian-temple',false]]},
 {provider:'', games:[['Shanp','shanp',false],['Sheru','sheru',false],['Kala Billa','kala-billa',false]]},
] as const;
type GameLaunch = {name:string;slug:string};
type Cabinet = (typeof import('../App'))['default'];
const MOBILE_LOADING_MS = 4000;
const loadingColors: Record<string, string> = {
 'fortune-tiger':'#ffb733', 'fortune-ox':'#ff6645', 'fortune-rabbit':'#e875f0',
 'lucky-piggy':'#ff85b4', 'fortune-mouse':'#ffde66', 'ganesha-fortune':'#e5a8ff',
 'hip-hoppanda':'#55dcad', 'spaceman':'#59d3ff', 'olympian-temple':'#77a7ff',
 'shanp':'#76e43a', 'sheru':'#ffc64d', 'kala-billa':'#bd55ff',
};

const tigerGame: GameLaunch = { name: 'Tiger Spin', slug: 'fortune-tiger' };
const avatar = '/arcade-art/avatar.webp';
const initialSymbols = new Set(INITIAL_GRID.flat().map(symbol => SYMBOLS[symbol].image));

function gameIcon(slug: string) {
 return `/arcade-art/${slug}.webp`;
}

function preloadImage(src: string, priority: 'high' | 'low' = 'high') {
 const image = new Image();
 image.fetchPriority = priority;
 image.src = src;
 return image.decode().catch(() => {});
}

function GameOpening({ game, mobile }: { game: GameLaunch; mobile: boolean }) {
 const [splashReady, setSplashReady] = useState(false);
 return (
  <div className={`ah-opening${mobile ? ' ah-opening-mobile' : ''}`} role="status">
   <div className="ah-opening-art">
    {!splashReady && <img className="ah-opening-icon" src={gameIcon(game.slug)} alt="" />}
    <img
     className="ah-opening-splash"
     src={`/game-loading/${game.slug}.webp`}
     alt=""
     hidden={!splashReady}
     decoding="async"
     fetchPriority={mobile ? 'high' : 'low'}
     onLoad={() => setSplashReady(true)}
    />
   </div>
   {mobile && <div className="ah-opening-track" aria-hidden="true">
    <span className="ah-opening-fill" style={{backgroundColor: loadingColors[game.slug] || '#ffcf57', animationDuration: `${MOBILE_LOADING_MS}ms`}} />
   </div>}
   <p>Opening {game.name}…</p>
  </div>
 );
}

function LobbyCard({ name, slug, baked, provider, firstRow, onPlay }:
 GameLaunch & { baked: boolean; provider: string; firstRow: boolean; onPlay: () => void }) {
 const [art, setArt] = useState<'loading' | 'ready' | 'missing'>('loading');
 return (
  <button
   type="button"
   className={`ah-lobby-card${art === 'ready' ? '' : ' ah-lobby-missing'}`}
   aria-label={`${name} — opens Tiger Spin demo`}
   onClick={onPlay}
  >
   {art !== 'missing' && <img
    src={gameIcon(slug)}
    alt=""
    width={186}
    height={250}
    loading={firstRow ? 'eager' : 'lazy'}
    decoding="async"
    fetchPriority={slug === tigerGame.slug ? 'high' : undefined}
    onLoad={() => setArt('ready')}
    onError={() => setArt('missing')}
   />}
   {(!baked || art !== 'ready') && <span className="ah-lobby-label">{name}{provider && <small>{provider}</small>}</span>}
  </button>
 );
}

function LobbyGames({ onPlay }: { onPlay: (game: GameLaunch) => void }) {
 return (
  <>
   <p className="ah-lobby-demo-label">All cards launch the same free Tiger Spin demo.</p>
   <div className="ah-lobby-grid">
    {gameGroups.flatMap((group, groupIndex) => group.games.map(([name, slug, baked], index) => (
     <LobbyCard
      key={slug}
      name={name}
      slug={slug}
      baked={baked}
      provider={group.provider}
      firstRow={groupIndex === 0 && index < 3}
      onPlay={() => onPlay({ name, slug })}
     />
    )))}
   </div>
  </>
 );
}

export default function ArcadeHub(){
 const [page,setPage]=useState<Page>('home');
 const [launch,setLaunch]=useState<(GameLaunch & { mobileLoading: boolean })|null>(null);
 const [Game,setGame]=useState<Cabinet|null>(null);
 const [trail,setTrail]=useState<Page[]>([]);
 const [data,setData]=useState(load);
 const [balance,setBalance]=useState(()=>loadPersistedState().balance);
 const [amount,setAmount]=useState('100');
 const [message,setMessage]=useState('');
 const [faqOpen,setFaqOpen]=useState<number|null>(null);
 const update=useCallback((fn:(d:Data)=>Data)=>setData(old=>{const next=fn(old);save(next);return next;}),[]);
 const onPracticeComplete=useCallback(()=>update(d=>({...d,practice:d.practice+1})),[update]);
 const navigate=(next:Page)=>{setTrail(t=>[...t,page]);setMessage('');setPage(next);};
 const startLaunch = async (game: GameLaunch) => {
  if (launch) return;
  const mobileLoading = window.matchMedia(MOBILE_LAYOUT_MEDIA).matches;
  setMessage('');
  setLaunch({...game, mobileLoading});

  const minimumLoading = mobileLoading
   ? new Promise<void>(resolve => window.setTimeout(resolve, MOBILE_LOADING_MS))
   : Promise.resolve();
  try {
   const board = preloadImage(mobileLoading ? ASSETS.mobileBoard : ASSETS.board);
   const preview = preloadImage(characterPreview(game.slug));
   if (!window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    void preview.then(() => preloadImage(characterPose(game.slug, 'idle').animated, 'low'));
   }
   for (const url of initialSymbols) void preloadImage(url, 'low');
   const [Cabinet] = await Promise.all([
    Game ?? import('../App').then(module => module.default),
    minimumLoading,
    board,
    preview,
   ]);
   if (!Game) setGame(() => Cabinet);
   navigate('game');
  } catch {
   setLaunch(null);
   setMessage('The game could not open. Reload the arcade to try again.');
  }
 };
 const tab=(next:Page)=>{setTrail([]);setMessage('');setPage(next);};
 const back=()=>{setMessage('');setPage(trail.at(-1)||'home');setTrail(t=>t.slice(0,-1));};
 const exitGame=()=>{setLaunch(null);setBalance(loadPersistedState().balance);back();};
 const claimDaily=()=>{const date=today();update(d=>{if(d.days.includes(date)||d.days.length>=daily.length)return d;const value=daily[d.days.length];return {...d,days:[...d.days,date],points:d.points+value,history:[{date,label:'Daily demo points',amount:value},...d.history]};});};
 const addCredits=()=>{const current=loadPersistedState();const next={...current,balance:current.balance+500};savePersistedState(next);setBalance(next.balance);update(d=>({...d,history:[{date:today(),label:'Free demo credits',amount:500},...d.history]}));setMessage('500 free practice credits added.');};
 const resetCredits=()=>{const current=loadPersistedState();savePersistedState({...current,balance:DEFAULT_BALANCE});setBalance(DEFAULT_BALANCE);setMessage('Practice balance reset.');};
 const link=typeof window!=='undefined'?window.location.origin+window.location.pathname:'';
 const copy=async()=>{try{await navigator.clipboard.writeText(link);setMessage('Arcade link copied.');}catch{setMessage('Copy the link manually.');}};
 const share=async()=>{try{if(navigator.share){await navigator.share({title:'Tiger Spin demo arcade',url:link});}else await copy();}catch{/* cancelled */}};
 const claimNovice=()=>update(d=>{if(d.claimed||!d.tutorial||d.practice<1)return d;return {...d,claimed:true,points:d.points+500,history:[{date:today(),label:'Tutorial demo points',amount:500},...d.history]};});
 if(launch && page !== 'game')return <GameOpening key={launch.slug} game={launch} mobile={launch.mobileLoading}/>;
 if(page==='game' && Game && launch)return <Game gameSlug={launch.slug} onLobby={exitGame} onPracticeComplete={onPracticeComplete}/>;
 const nav=[{page:'home' as const,label:'Arcade',icon:Home},{page:'promotion' as const,label:'Promotion',icon:Gift},{page:'withdraw' as const,label:'Withdrawals',icon:Wallet},{page:'support' as const,label:'Support',icon:Headphones},{page:'profile' as const,label:'Information',icon:User}];
 const primary=nav.some(n=>n.page===page);
 const promotions=[{page:'invite' as const,title:'INVITE FRIENDS',desc:'Share the free demo arcade',icon:<Share2/>},{page:'novice' as const,title:'NOVICE REWARD',desc:'Complete the practice tutorial · 500 demo points',icon:<Trophy/>},{page:'daily' as const,title:'DAILY BONUS',desc:'Optional check-in · virtual points only',icon:<Coins/>}];
 return <div className="ah-frame">
 <div className="ah-shell">
 {page==='home'?<header className="ah-profiletop"><span className="ah-avatar"><img src={avatar} alt="" width={48} height={48} decoding="async"/></span><div><b>Tiger Player</b><small>Practice account</small></div><button className="ah-balance" onClick={()=>navigate('deposit')}><Coins size={18}/>{fmt(balance)}<Plus size={20}/></button></header>:<header className="ah-header">{page!=='promotion'&&page!=='profile'&&<button aria-label="Back" onClick={back}><ArrowLeft/></button>}<h1>{titles[page]}</h1>{page==='withdraw'&&<button aria-label="History" onClick={()=>navigate('history')}><History/></button>}</header>}
 <div className="ah-notice">DEMO ONLY · No real money, deposits or cash withdrawals</div>
 <main className="ah-content" key={page}>
 {page==='home'&&<LobbyGames onPlay={startLaunch}/>}
 {page==='promotion'&&promotions.map(p=><Banner key={p.page} title={p.title} desc={p.desc} icon={p.icon} action={()=>navigate(p.page)}/>)}
 {page==='daily'&&<><Banner title="DAILY BONUS" desc="Optional daily check-in for virtual points" icon={<Coins/>}/><div className="ah-days">{daily.map((value,i)=>{const claimed=i<data.days.length;const available=i===data.days.length&&!data.days.includes(today());return <section className="ah-panel ah-day" key={i}><h3>DAY {i+1}</h3><Coins size={36}/><b>{value} pts</b><button className="ah-primary" disabled={!available} onClick={claimDaily}>{claimed?'Claimed':available?'CHECK IN':'Unavailable'}</button></section>;})}</div><p className="ah-muted">Missed days do not reset your progress. Points have no cash value.</p></>}
 {page==='novice'&&<><Banner title="NOVICE TASK" desc="Learn how the demo works · 500 virtual points" icon={<Trophy/>}/><section className="ah-panel"><h3>Tiger Spin tutorial</h3><p>Read the practice-mode guide.</p><p className="ah-muted">Outcomes are scripted for demonstration; credits cannot be cashed out.</p><button className="ah-primary" disabled={data.tutorial} onClick={()=>update(d=>({...d,tutorial:true}))}>{data.tutorial?'Completed':'Mark guide read'}</button></section><section className="ah-panel"><h3>Try one practice round</h3><progress value={Math.min(1,data.practice)} max={1}/><p>{Math.min(1,data.practice)}/1 complete</p><button className="ah-primary" onClick={()=>startLaunch(tigerGame)}>GO</button></section><button className="ah-primary ah-wide" disabled={data.claimed||!data.tutorial||data.practice<1} onClick={claimNovice}>{data.claimed?'Received':'Receive 500 demo points'}</button></>}
 {page==='invite'&&<><Banner title="INVITE FRIENDS" desc="Share the demo arcade" icon={<Share2/>}/><section className="ah-panel"><h3>My invitation</h3><p>No tracked registrations or referral payments in demo mode.</p></section><section className="ah-panel"><h3>My Rewards</h3><p className="ah-big">{data.points} virtual points</p><p className="ah-muted">Earned from optional check-in and tutorial. Not cash.</p></section><section className="ah-panel"><h3>Share to your social media</h3><button className="ah-primary" onClick={share}><Share2 size={18}/> Share link</button><div className="ah-copy"><input aria-label="Share link" readOnly value={link}/><button className="ah-primary" onClick={copy}><Copy size={16}/> Copy</button></div></section></>}
 {page==='withdraw'&&<><section className="ah-panel"><div className="ah-row"><div><strong className="ah-big">{fmt(balance)} credits</strong><p>Account balance</p></div><button aria-label="Refresh balance" onClick={()=>setBalance(loadPersistedState().balance)}><RefreshCw/></button></div><hr/><p>Withdrawable amount: <b>0.00</b></p></section><div className="ah-amounts">{amounts.map(n=><button key={n} className={amount===String(n)?'selected':''} onClick={()=>setAmount(String(n))}>{fmt(n)}</button>)}</div><input aria-label="Demo withdrawal amount" className="ah-input" inputMode="numeric" value={amount} onChange={e=>setAmount(e.target.value.replace(/[^0-9]/g,''))}/><button className="ah-primary ah-wide" disabled={!Number.isFinite(Number(amount))||Number(amount)<=0} onClick={()=>navigate('account')}>Preview withdrawal</button><p className="ah-muted">Preview only. No actual funds can be withdrawn.</p></>}
 {page==='account'&&<section className="ah-panel"><h3>Withdrawal amount: {fmt(Number(amount)||0)} demo credits</h3><p>This is an example form. No personal or banking information is collected.</p>{['Account Name','Bank Name','Account Number','IFSC','Phone number'].map((label,i)=><label className="ah-field" key={label}>{label}<input disabled value={['Demo Player','Example Bank','•••• 0000','DEMO0000000','••••••0000'][i]} readOnly/></label>)}<button className="ah-primary ah-wide" onClick={()=>{setMessage('Preview complete. No payment or transfer was made.');}}>Confirm preview</button></section>}
 {page==='deposit'&&<section className="ah-panel"><h3>Practice balance</h3><p className="ah-big">{fmt(balance)} credits</p><p>Free credits are for this local demo only.</p><button className="ah-primary ah-wide" onClick={addCredits}><Plus/> Add 500 free credits</button><button className="ah-outline ah-wide" onClick={resetCredits}>Reset demo balance</button></section>}
 {page==='history'&&<section className="ah-panel"><h3>Local activity</h3>{data.history.length?data.history.map((e,i)=><div className="ah-row ah-log" key={i}><span>{e.label}<small>{e.date}</small></span><b>+{e.amount}</b></div>):<p>No activity yet.</p>}</section>}
 {page==='support'&&<><Banner title="CUSTOMER SERVICE" desc="Demo help and frequently asked questions" icon={<Headphones/>}/><h2>Common problems</h2>{faq.map(([q,a],i)=><section key={q} className="ah-panel ah-faq"><button aria-expanded={faqOpen===i} onClick={()=>setFaqOpen(faqOpen===i?null:i)}>{q}<ChevronRight/></button>{faqOpen===i&&<p>{a}</p>}</section>)}</>}
 {page==='profile'&&<><section className="ah-panel"><div className="ah-row"><span className="ah-avatar"><img src={avatar} alt="" width={48} height={48} decoding="async"/></span><div><h3>Tiger Player</h3><p>Practice account · {fmt(balance)} credits</p></div></div><div className="ah-shortcuts"><button onClick={()=>navigate('withdraw')}><ArrowUpToLine/>Withdrawals</button><button onClick={()=>navigate('deposit')}><ArrowDownToLine/>Demo credits</button></div></section><section className="ah-panel">{([{page:'invite',label:'Invite',icon:Share2},{page:'language',label:'Language',icon:Globe},{page:'history',label:'History',icon:History},{page:'about',label:'About',icon:Info}] as const).map(item=><button className="ah-menu" key={item.page} onClick={()=>navigate(item.page)}><item.icon/>{item.label}<ChevronRight/></button>)}</section></>}
 {page==='language'&&<section className="ah-panel"><h3>English</h3><p>English is the currently supported interface language.</p><p>हिंदी इंटरफ़ेस अभी उपलब्ध नहीं है।</p></section>}
 {page==='about'&&<section className="ah-panel"><h3><CircleHelp size={20}/> Tiger Spin Demo Arcade</h3><p>Free, scripted practice game. No real gambling, paid deposits, financial account collection, or cash prizes. Activity is stored on this device.</p></section>}
 {message&&<p className="ah-message" role="status">{message}</p>}
 </main>
 {primary&&<nav className="ah-nav" aria-label="Main navigation">{nav.map(n=><button key={n.page} aria-current={page===n.page?'page':undefined} onClick={()=>tab(n.page)}><n.icon/><span>{n.label}</span></button>)}</nav>}
 </div></div>;
}

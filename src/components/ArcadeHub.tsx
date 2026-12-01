import { useCallback, useState, type ReactNode } from 'react';
import { ArrowLeft, ChevronRight, CircleHelp, Globe, Headphones, Info, Share2, Coins, Wallet, History } from 'lucide-react';
import { ArcadeNavigation } from './ArcadeNavigation';
import { DailyBonus } from './DailyBonus';
import { PromotionHome } from './PromotionHome';
import { InviteFriends, NoviceTask } from './PromotionRewards';
import { characterPose, characterPreview } from '../game/characters';
import { ASSETS, INITIAL_GRID, MOBILE_LAYOUT_MEDIA, SYMBOLS } from '../game/constants';
import { loadPersistedState, savePersistedState } from '../game/engine';
import './arcadeHub.css';

type Page = 'wallet'|'withdraw'|'home'|'promotion'|'support'|'profile'|'invite'|'novice'|'daily'|'history'|'about'|'language'|'game';
type Entry = { date:string; label:string; amount:number };
type Data = { days:string[]; practice:number; tutorial:boolean; claimed:boolean; points:number; history:Entry[]; language:string; name:string };
const KEY='tiger-hub-v1';
const daily=[10,30,20,20,20,20,50];
const noviceReward = 500;
const initial:Data={days:[],practice:0,tutorial:false,claimed:false,points:0,history:[],language:'English',name:'Tiger Player'};
function load():Data {try {const raw=JSON.parse(localStorage.getItem(KEY)||'null');return raw?{...initial,...raw}:initial;}catch{return initial;}}
function save(data:Data){try{localStorage.setItem(KEY,JSON.stringify(data));}catch{/* private browsing */}}
function today(){const d=new Date();return [d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-');}
const titles:Partial<Record<Page,string>>={wallet:'Add Wallet',withdraw:'Withdrawal',support:'Customer Service',profile:'My Account',history:'Demo history',about:'About',language:'Language'};
const faq=[
 ['Is this platform worth trusting?','Tiger Spin is a scripted practice game, not a real-money service. Never enter bank or payment credentials.'],
 ['Why is the game loading slowly or not opening?','Try refreshing the page or switching off full effects in game settings.'],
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
 const [balance,setBalance]=useState(()=>loadPersistedState().balance);
 const [method,setMethod]=useState('Bank transfer');
 const [data,setData]=useState(load);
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
 const exitGame=()=>{setBalance(loadPersistedState().balance);setLaunch(null);back();};
 const claimDaily=()=>{const date=today();update(d=>{if(d.days.includes(date)||d.days.length>=daily.length)return d;const value=daily[d.days.length];return {...d,days:[...d.days,date],points:d.points+value,history:[{date,label:'Daily demo points',amount:value},...d.history]};});};
 const link=typeof window!=='undefined'?window.location.origin+window.location.pathname:'';
 const copy=async(copiedMessage = 'Arcade link copied.')=>{try{await navigator.clipboard.writeText(link);setMessage(copiedMessage);}catch{setMessage('Copy the link manually.');}};
 const share=async()=>{try{if(navigator.share){await navigator.share({title:'Tiger Spin demo arcade',url:link});}else await copy();}catch{/* cancelled */}};
 const claimNovice=()=>update(d=>{if(d.claimed||!d.tutorial||d.practice<1)return d;return {...d,claimed:true,points:d.points+noviceReward,history:[{date:today(),label:'Tutorial demo points',amount:noviceReward},...d.history]};});
 if(launch && page !== 'game')return <GameOpening key={launch.slug} game={launch} mobile={launch.mobileLoading}/>;
 if(page==='game' && Game && launch)return <Game gameSlug={launch.slug} onLobby={exitGame} onPracticeComplete={onPracticeComplete}/>;
 if (page === 'daily') return (
  <DailyBonus
   rewards={daily}
   claimedCount={data.days.length}
   claimedToday={data.days.includes(today())}
   onBack={back}
   onClaim={claimDaily}
  />
 );
 if (page === 'invite') return (
  <InviteFriends points={data.points} link={link} message={message} onBack={back} onCopy={copy} onShare={share} />
 );
 if (page === 'novice') return (
  <NoviceTask
   reward={noviceReward}
   guideRead={data.tutorial}
   practiceComplete={data.practice >= 1}
   claimed={data.claimed}
   onBack={back}
   onRead={() => update(d => ({ ...d, tutorial: true }))}
   onPlay={() => startLaunch(tigerGame)}
   onClaim={claimNovice}
  />
 );
 const navigation = <ArcadeNavigation current={page} onTab={tab} />;
 if (page === 'promotion') return <PromotionHome onOpen={navigate} navigation={navigation} />;
 return <div className="ah-frame">
 <div className="ah-shell">
 {page==='home'?<header className="ah-profiletop">
   <span className="ah-avatar"><img src={avatar} alt="" width={48} height={48} decoding="async"/></span>
   <button type="button" className="ah-player-name" aria-label="My Account" onClick={()=>tab('profile')}><b>{data.name}</b><small>Practice account</small></button>
   <button type="button" className="ah-account-link" aria-label={`Wallet, ${balance} practice coins`} onClick={()=>navigate('withdraw')}><Wallet aria-hidden="true" size={17}/><Coins aria-hidden="true" size={15}/>{balance.toLocaleString('en-IN',{minimumFractionDigits:2, maximumFractionDigits:2})}</button>
   <button type="button" className="ah-account-link" aria-label="+ Add Wallet" title="Add Wallet" onClick={()=>navigate('wallet')}>+</button>
 </header>:<header className="ah-header">{page!=='profile'&&<button aria-label="Back" onClick={back}><ArrowLeft/></button>}<h1>{titles[page]}</h1></header>}
 <div className="ah-notice">DEMO ONLY · No real money, deposits or cash withdrawals</div>
 <main className="ah-content" key={page}>
 {page==='home'&&<LobbyGames onPlay={startLaunch}/>}
 {page==='wallet'&&<section className="ah-panel">
   <h2>Practice wallet</h2>
   <p aria-live="polite">{balance.toLocaleString('en-IN')} practice coins</p>
   <button type="button" className="ah-primary" onClick={()=>{
     const current=loadPersistedState();
     const nextBalance=current.balance+500;
     savePersistedState({...current,balance:nextBalance});
     setBalance(nextBalance);
     setMessage('500 practice coins added.');
   }}>+ Add 500 practice coins</button>
 </section>}
 {page==='withdraw'&&<section className="ah-panel">
   <h2>Available to withdraw</h2><strong className="ah-big">₹0.00</strong>
   <label className="ah-field">Withdrawal method
    <select value={method} onChange={event=>setMethod(event.target.value)}>
     {['Bank transfer','Paytm','PhonePe','Google Pay'].map(name=><option key={name}>{name}</option>)}
    </select>
   </label>
   <p role="status">Cash payouts via {method} are unavailable. Your wallet holds practice coins.</p>
 </section>}
 {page==='history'&&<section className="ah-panel"><h3>Local activity</h3>{data.history.length?data.history.map((e,i)=><div className="ah-row ah-log" key={i}><span>{e.label}<small>{e.date}</small></span><b>+{e.amount}</b></div>):<p>No activity yet.</p>}</section>}
 {page==='support'&&<><Banner title="CUSTOMER SERVICE" desc="Demo help and frequently asked questions" icon={<Headphones/>}/><h2>Common problems</h2>{faq.map(([q,a],i)=><section key={q} className="ah-panel ah-faq"><button aria-expanded={faqOpen===i} onClick={()=>setFaqOpen(faqOpen===i?null:i)}>{q}<ChevronRight/></button>{faqOpen===i&&<p>{a}</p>}</section>)}</>}
 {page==='profile'&&<>
   <section className="ah-panel">
    <div className="ah-row ah-account-profile">
     <span className="ah-avatar"><img src={avatar} alt="" width={48} height={48} decoding="async"/></span>
     <div className="ah-player-name"><h3>{data.name}</h3><small>Practice account</small></div>
    </div>
    <form className="ah-account-form" onSubmit={event=>{
     event.preventDefault();
     const name = String(new FormData(event.currentTarget).get('displayName') ?? '').trim();
     if (!name) { setMessage('Enter a display name.'); return; }
     update(d=>({...d,name}));
     setMessage('Display name saved.');
    }}>
     <label className="ah-field">Display name<input name="displayName" autoComplete="nickname" defaultValue={data.name} maxLength={32} required/></label>
     <button type="submit" className="ah-primary">Save profile</button>
    </form>
   </section>
   <section className="ah-panel">{([{page:'invite',label:'Invite',icon:Share2},{page:'language',label:'Language',icon:Globe},{page:'history',label:'History',icon:History},{page:'about',label:'About',icon:Info}] as const).map(item=><button className="ah-menu" key={item.page} onClick={()=>navigate(item.page)}><item.icon/>{item.label}<ChevronRight/></button>)}</section></>}
 {page==='language'&&<section className="ah-panel"><h3>English</h3><p>English is the currently supported interface language.</p><p>हिंदी इंटरफ़ेस अभी उपलब्ध नहीं है।</p></section>}
 {page==='about'&&<section className="ah-panel"><h3><CircleHelp size={20}/> Tiger Spin Demo Arcade</h3><p>Free, scripted practice game. No real gambling, paid deposits, financial account collection, or cash prizes. Activity is stored on this device.</p></section>}
 {message&&<p className="ah-message" role="status">{message}</p>}
 </main>
 {navigation}
 </div></div>;
}

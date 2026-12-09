import { useCallback, useEffect, useRef, useState } from 'react';
import type { User } from 'firebase/auth';
import { ArrowLeft, ChevronRight, CircleHelp, Globe, Headphones, Info, Share2, History } from 'lucide-react';
import { ArcadeNavigation } from './ArcadeNavigation';
import { DailyBonus } from './DailyBonus';
import { PromotionHome } from './PromotionHome';
import { getClaim, type Claim, type Action } from '../game/promotion';
import { InviteFriends, NoviceTask } from './PromotionRewards';
import { characterPose, characterPreview } from '../game/characters';
import { ASSETS, INITIAL_GRID, MOBILE_LAYOUT_MEDIA, SYMBOLS } from '../game/constants';
import { loadPersistedState, savePersistedState, purchaseScratchCard, revealScratchCard, nextScratchCard, SCRATCH_PRICE, type ScratchTicket } from '../game/engine';
import './arcadeHub.css';
import Cricket from './Cricket';
import { Bombs, TeenPatti } from './PracticeTables';
import DragonTiger from './DragonTiger';

type Page = 'withdraw'|'home'|'promotion'|'support'|'profile'|'invite'|'novice'|'daily'|'history'|'about'|'language'|'game';
type Entry = { date:string; label:string; amount:number };
type WithdrawalDraft = { date:string; amount:number; method:string; destination:string };
type Data = { promotionClaims:Claim[]; withdrawals:WithdrawalDraft[]; days:string[]; practice:number; points:number; watchedVideos:string[]; history:Entry[]; language:string; name:string };
const KEY='tiger-hub-v1';
const daily=[10,30,20,20,20,20,50];

const initial:Data={promotionClaims:[],withdrawals:[],days:[],practice:0,points:0,watchedVideos:[],history:[],language:'English',name:'Tiger Player'};
function load():Data {try {const raw=JSON.parse(localStorage.getItem(KEY)||'null');return raw?{...initial,...raw}:initial;}catch{return initial;}}
function save(data:Data){try{localStorage.setItem(KEY,JSON.stringify(data));}catch{/* private browsing */}}
function today(){const d=new Date();return [d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-');}
const titles:Partial<Record<Page,string>>={withdraw:'Withdrawal',support:'Customer Service',profile:'My Account',history:'Activity history',about:'About',language:'Language'};
const faq=[
 ['Is this platform worth trusting?','Tiger Spin is a scripted practice game, not a real-money service. Never enter bank or payment credentials.'],
 ['Why is the game loading slowly or not opening?','Try refreshing the page or switching off full effects in game settings.'],
];
const gameGroups = [
 {provider:'PG', games:[['Fortune Tiger','fortune-tiger',true],['Fortune Ox','fortune-ox',true],['Fortune Rabbit','fortune-rabbit',true],['Lucky Piggy','lucky-piggy',true],['Fortune Mouse','fortune-mouse',true],['Ganesha Fortune','ganesha-fortune',false],['Hip HopPanda','hip-hoppanda',false]]},
 {provider:'PP', games:[['Spaceman','spaceman',false]]},
 {provider:'JDB', games:[['Olympian Temple','olympian-temple',false]]},
 {provider:'', games:[['Shanp','shanp',false],['Sheru','sheru',false],['Kala Billa','kala-billa',false],['Dragon Tiger','dragon-tiger',true],['Cricket','cricket',true],['Bombs','bombs',false],['Teen Patti','teen-patti',false]]},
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
 if (slug === 'bombs' || slug === 'teen-patti') return (
  <button type="button" className={'ah-lobby-card pt-cover pt-cover-' + slug} aria-label={'Open ' + name} onClick={onPlay}>
   <span className="pt-cover-art" aria-hidden="true">{slug === 'bombs'
     ? <><span className="pt-cover-fuse">💣</span><span className="pt-cover-gem">💎</span></>
     : <><i>A♠</i><i>K♥</i><i>Q♣</i></>}</span>
   <strong>{name}</strong>
  </button>
 );
 return (
  <button
   type="button"
   className={`ah-lobby-card${art === 'ready' ? '' : ' ah-lobby-missing'}`}
   aria-label={`Open ${name}`}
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

export default function ArcadeHub({ user, onLogout }: { user: User; onLogout: () => void }){
 const [page,setPage]=useState<Page>('home');
 const [launch,setLaunch]=useState<(GameLaunch & { mobileLoading: boolean })|null>(null);
 const [Game,setGame]=useState<Cabinet|null>(null);
 const [trail,setTrail]=useState<Page[]>([]);
 const [balance,setBalance]=useState(()=>loadPersistedState().balance);
 const [scratchTicket,setScratchTicket]=useState<ScratchTicket|undefined>(()=>loadPersistedState().scratchTicket);
 const [method,setMethod]=useState('Bank transfer');
 const [data,setData]=useState(load);
 useEffect(() => { if (user.displayName) update(d => ({...d, name: user.displayName || d.name})); }, [user.uid, user.displayName]);
 const [message,setMessage]=useState('');
 const [faqOpen,setFaqOpen]=useState<number|null>(null);
 const availableBalance=Math.max(0, Math.round((balance-data.withdrawals.reduce((sum,request)=>sum+request.amount,0))*100)/100);
 const musicRef = useRef<HTMLAudioElement | null>(null);
 const lowerDragonMusic=useCallback((lower:boolean)=>{
   if(musicRef.current)musicRef.current.volume=lower?0.045:0.2;
 },[]);
 const [musicEnabled, setMusicEnabled] = useState(() => {
   try { return localStorage.getItem('tiger-background-music') !== 'off'; }
   catch { return true; }
 });
 const toggleMusic = () => {
   const enabled = !musicEnabled;
   const music = musicRef.current;
   if (enabled && music) void music.play().catch(() => {});
   else music?.pause();
   setMusicEnabled(enabled);
   try { localStorage.setItem('tiger-background-music', enabled ? 'on' : 'off'); }
   catch { /* Browser storage unavailable. */ }
 };
 const musicTrack = page === 'game' && launch?.slug === 'dragon-tiger'
   ? '/assets/dragon-tiger/audio/background.m4a'
   : launch?.slug === 'sheru' ? '/assets/sheru-theme.mp3' : '/assets/tiger-background.ogg';
 const musicAllowed = musicEnabled;
 useEffect(() => {
   const music = new Audio();
   music.preload = 'none';
   music.loop = true;
   music.volume = 0.2;
   musicRef.current = music;
   return () => { music.pause(); musicRef.current = null; };
 }, []);
 useEffect(() => {
   const music = musicRef.current;
   if (!music) return;
   if (music.getAttribute('src') !== musicTrack) music.src = musicTrack;
   const play = () => {
     if (!document.hidden && music.paused) void music.play().catch(() => {});
   };
   if (!musicAllowed) { music.pause(); return; }
   const syncVisibility = () => { if (document.hidden) music.pause(); else play(); };
   window.addEventListener('click', play);
   document.addEventListener('visibilitychange', syncVisibility);
   play();
   return () => {
     window.removeEventListener('click', play);
     document.removeEventListener('visibilitychange', syncVisibility);
   };
 }, [musicAllowed, musicTrack]);
 const update=useCallback((fn:(d:Data)=>Data)=>setData(old=>{const next=fn(old);save(next);return next;}),[]);
 const playScratch=(action:'buy'|'reveal'|'next',id?:string,quantity=1)=>{
  const state=loadPersistedState();
  const next=action==='buy'?purchaseScratchCard(state,Date.now()+'-'+Math.random().toString(36).slice(2),Array.from({length:Math.min(5,Math.max(0,quantity))},()=>Math.random()),data.withdrawals.reduce((sum,request)=>sum+request.amount,0),quantity):action==='next'?nextScratchCard(state):revealScratchCard(state,id||'');
  if(!next)return;
  savePersistedState(next);setBalance(next.balance);setScratchTicket(next.scratchTicket);
  if(action==='next')return;
  const amount=action==='buy'?-SCRATCH_PRICE*quantity:next.scratchTicket!.credited;
  update(d=>({...d,history:[{date:today(),label:action==='buy'?'Scratch Card purchase':'Scratch Card reward',amount},...d.history]}));
 };
 const onPracticeComplete=useCallback(()=>update(d=>({...d,practice:d.practice+1})),[update]);
 const navigate=(next:Page)=>{setTrail(t=>[...t,page]);setMessage('');setPage(next);};
 const startLaunch = async (game: GameLaunch) => {
  if (launch) return;
  if (['dragon-tiger', 'cricket', 'bombs', 'teen-patti'].includes(game.slug)) { setLaunch({...game,mobileLoading:false}); navigate('game'); return; }
  const music = musicRef.current;
  if (game.slug === 'sheru' && music) {
   music.src = '/assets/sheru-theme.mp3';
   if (musicEnabled) void music.play().catch(() => {});
  }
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
 const claimDaily=()=>{const date=today();update(d=>{if(d.days.includes(date)||d.days.length>=daily.length)return d;const value=daily[d.days.length];return {...d,days:[...d.days,date],points:d.points+value,history:[{date,label:'Daily virtual points',amount:value},...d.history]};});};
 const rewardVideo=(id:string)=>update(d=>{
  if(d.watchedVideos?.includes(id))return d;
  return {...d,watchedVideos:[...(d.watchedVideos||[]),id],points:d.points+50,history:[{date:today(),label:'Video watch reward',amount:50},...d.history]};
 });
 const link='https://tiger-spin.pages.dev/assets/TigerSpin.apk';
 const copy=async(copiedMessage = 'APK download link copied.')=>{try{await navigator.clipboard.writeText(link);setMessage(copiedMessage);}catch{setMessage('Copy the link manually.');}};
 const share=async()=>{try{if(navigator.share){await navigator.share({title:'Download Tiger Spin for Android',url:link});}else await copy();}catch{/* cancelled */}};
 if(launch && page !== 'game')return <GameOpening key={launch.slug} game={launch} mobile={launch.mobileLoading}/>;
 if(page === 'game' && (launch?.slug === 'bombs' || launch?.slug === 'teen-patti')) {
  const Table = launch.slug === 'bombs' ? Bombs : TeenPatti;
  return <Table lowerMusic={lowerDragonMusic} onLobby={exitGame} reserved={data.withdrawals.reduce((sum, item) => sum + item.amount, 0)}/>;
 }
 if(page==='game' && launch?.slug==='cricket')return <Cricket lowerMusic={lowerDragonMusic} onLobby={exitGame} onBonus={()=>navigate('daily')}/>;
 if(page==='game' && launch?.slug==='dragon-tiger')return <DragonTiger lowerMusic={lowerDragonMusic} onLobby={exitGame} musicEnabled={musicEnabled} onToggleMusic={toggleMusic}/>;
 if(page==='game' && Game && launch)return <Game gameSlug={launch.slug} onLobby={exitGame} musicEnabled={musicEnabled} onToggleMusic={toggleMusic} onPracticeComplete={onPracticeComplete}/>;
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
 if (page === 'novice') return <NoviceTask onBack={back} points={data.points} watchedVideos={data.watchedVideos||[]} onReward={rewardVideo} />;
 const navigation = <ArcadeNavigation current={page} onTab={tab} />;
 if (page === 'promotion') return <PromotionHome wallet={availableBalance} scratchTicket={scratchTicket} onScratch={playScratch} onOpen={navigate} navigation={navigation} claims={data.promotionClaims||[]} points={data.points} date={today()} claim={(action:Action,value='',roll=0)=>update(d=>{
  const date=today(); const spinCost=action==='spin'&&value==='paid'?5:0;
  if(d.points<spinCost)return d;
  const reward=getClaim(d.promotionClaims||[],d.points,action,date,value,roll);
  if(!reward)return d;
  const entries=[{date,label:reward.label,amount:reward.amount},...(spinCost?[{date,label:'Lucky Spin cost',amount:-spinCost}]:[])];
  return {...d,promotionClaims:[reward,...(d.promotionClaims||[])],points:d.points+reward.amount-spinCost,history:entries.concat(d.history)};
 })} />;
 return <div className="ah-frame">
 <div className="ah-shell">
 {page==='home'?<header className="ah-profiletop">
   <span className="ah-avatar"><img src={avatar} alt="" width={48} height={48} decoding="async"/></span>
   <button type="button" className="ah-player-name" aria-label="My Account" onClick={()=>tab('profile')}><b>{data.name}</b><small>Practice account</small></button>
   <span className="ah-account-link" role="group" aria-label={`Wallet, ₹${balance} virtual balance`}><img alt="" width={47} height={33} src="data:image/webp;base64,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"/>₹{balance.toLocaleString('en-IN',{minimumFractionDigits:2, maximumFractionDigits:2})}</span>
 </header>:<header className="ah-header">{page!=='profile'&&<button aria-label="Back" onClick={back}><ArrowLeft/></button>}<h1>{titles[page]}</h1></header>}
 <main className="ah-content" key={page}>
 {page==='home'&&<LobbyGames onPlay={startLaunch}/>}
 {page==='withdraw'&&<section className="ah-panel">
   <h2>Practice withdrawal</h2>
   <p>Simulation only. No money is sent.</p>
   <form className="ah-account-form" autoComplete="off" onSubmit={event=>{
     event.preventDefault();
     const form=event.currentTarget;
     const fields=new FormData(form);
     const amount=Number(fields.get('amount'));
     const currentBalance=loadPersistedState().balance;
     const available=Math.max(0,currentBalance-data.withdrawals.reduce((sum,request)=>sum+request.amount,0));
     if (!Number.isFinite(amount)||amount<0.01||amount>available) {
       setMessage('Enter an amount within your available practice balance.');
       return;
     }
     const phone=String(fields.get('phone')??'').trim();
     const account=String(fields.get('account')??'').trim();
     const ifsc=String(fields.get('ifsc')??'').trim().toUpperCase();
     const bankName=String(fields.get('bankName')??'').trim();
     if (method==='Bank transfer' ? (!/^[0-9]{9,18}$/.test(account)||!/^[A-Z]{4}0[A-Z0-9]{6}$/.test(ifsc)||!bankName) : !/^[6-9][0-9]{9}$/.test(phone)) {
       setMessage(method==='Bank transfer' ? 'Enter a valid bank name, account number and IFSC.' : 'Enter a valid 10-digit mobile number.');
       return;
     }
     const destination=method==='Bank transfer' ? `${bankName} · account ending ${account.slice(-4)}` : `Mobile ending ${phone.slice(-4)}`;

     const request={date:today(),amount,method,destination};
     update(d=>({...d,withdrawals:[request,...d.withdrawals]}));
     form.reset();
     setMessage('Waiting · 5–7 days (simulation). Request saved on this device.');
   }}>
    <div className="ah-field"><input aria-label="Withdrawal amount in rupees" required name="amount" type="number" inputMode="decimal" min={0.01} max={availableBalance} step="0.01" placeholder="Enter amount (₹)"/></div>
    <label className="ah-field">Payout method<select value={method} onChange={event=>{setMethod(event.target.value);setMessage('');}}>
     {['Bank transfer','Paytm','PhonePe','Google Pay'].map(name=><option key={name}>{name}</option>)}
    </select></label>
    {method==='Bank transfer' ? <>
     <label className="ah-field">Bank name<input name="bankName" required maxLength={80} placeholder="Enter bank name" autoComplete="off"/></label>
     <label className="ah-field">Account number<input name="account" required inputMode="numeric" pattern="[0-9]{9,18}" minLength={9} maxLength={18} placeholder="Enter account number" autoComplete="off"/></label>
     <label className="ah-field">IFSC code<input name="ifsc" required pattern="[A-Za-z]{4}0[A-Za-z0-9]{6}" maxLength={11} placeholder="e.g. SBIN0001234" autoCapitalize="characters" autoComplete="off"/></label>
    </> : <label className="ah-field">{method} mobile number<input name="phone" required type="tel" inputMode="numeric" pattern="[6-9][0-9]{9}" minLength={10} maxLength={10} placeholder="Enter 10-digit mobile number" autoComplete="off"/></label>}
    <p>Practice request only. Details are not sent or saved; the request list shows masked information.</p>
    <button type="submit" className="ah-primary" disabled={availableBalance<0.01}>Submit request</button>
   </form>
   {data.withdrawals.length>0&&<section><h3>Saved requests</h3>{data.withdrawals.map((item,i)=><div className="ah-row ah-log" key={i}><span>{item.method}<small>{item.date} · {item.destination}</small><small>Waiting · 5–7 days (simulation)</small></span><b>₹{item.amount.toLocaleString('en-IN')}</b></div>)}</section>}
 </section>}
 {page==='history'&&<section className="ah-panel"><h3>Local activity</h3>{data.history.length?data.history.map((e,i)=><div className="ah-row ah-log" key={i}><span>{e.label.replace(/\b(?:daily virtual points|welcome points)\b/gi,match=>match.toLowerCase().startsWith('daily')?'Daily bonus':'Welcome bonus').replace(/\bdemo\b/gi,'virtual')}<small>{e.date}</small></span><b>{e.amount<0?'−':'+'}₹{Math.abs(e.amount).toLocaleString('en-IN')}</b></div>):<p>No activity yet.</p>}</section>}
 {page==='support'&&<>
   <div className="ah-banner"><strong>CUSTOMER SERVICE</strong><i aria-hidden="true"><Headphones/></i></div>
   <h2>Common problems</h2>{faq.map(([q,a],i)=><section key={q} className="ah-panel ah-faq"><button aria-expanded={faqOpen===i} onClick={()=>setFaqOpen(faqOpen===i?null:i)}>{q}<ChevronRight/></button>{faqOpen===i&&<p>{a}</p>}</section>)}
 </>}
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
     <button type="button" className="ah-primary" onClick={onLogout}>Log out</button>
    </form>
   </section>
   <section className="ah-panel">{([{page:'invite',label:'Invite',icon:Share2},{page:'language',label:'Language',icon:Globe},{page:'history',label:'History',icon:History},{page:'about',label:'About',icon:Info}] as const).map(item=><button className="ah-menu" key={item.page} onClick={()=>navigate(item.page)}><item.icon/>{item.label}<ChevronRight/></button>)}</section></>}
 {page==='language'&&<section className="ah-panel"><h3>English</h3><p>English is the currently supported interface language.</p><p>हिंदी इंटरफ़ेस अभी उपलब्ध नहीं है।</p></section>}
 {page==='about'&&<section className="ah-panel"><h3><CircleHelp size={20}/> Tiger Spin Arcade</h3><p>Free, scripted practice game. No real gambling, paid deposits, financial account collection, or cash prizes. Activity is stored on this device.</p></section>}
 {message&&<p className="ah-message" role="status">{message}</p>}
 </main>
 {navigation}
 </div></div>;
}

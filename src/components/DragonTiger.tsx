import {useEffect,useRef,useState} from 'react';
import type {CSSProperties} from 'react';
import {loadPersistedState} from '../game/engine';
type Side='Dragon'|'Tiger'|'Tie';
type RoundSound='chip'|'countdown'|'start'|'stop'|'card-reveal'|'dragon-win'|'tiger-win'|'result';
const dtAudioPath=(name:string)=>'/assets/dragon-tiger/audio/'+name+'.mp3';
function useRoundAudio(soundEnabled:boolean){
 const context=useRef<AudioContext|null>(null);
 const buffers=useRef<Partial<Record<RoundSound,AudioBuffer>>>({});
 const pending=useRef<Partial<Record<RoundSound,ArrayBuffer>>>({});
 const enabled=useRef(soundEnabled);
 enabled.current=soundEnabled;
 const lastChip=useRef(0);
 const active=useRef(new Set<AudioScheduledSourceNode>());
 const track=(source:AudioScheduledSourceNode)=>{active.current.add(source);source.onended=()=>active.current.delete(source);};
 const play=(name:RoundSound,volume=.5)=>{
   const ctx=context.current;
   if(!enabled.current||!ctx||ctx.state!=='running'||document.hidden)return;
   const now=ctx.currentTime;
   if(name==='chip'&&now-lastChip.current<.09)return;
   if(name==='chip')lastChip.current=now;
   const buffer=buffers.current[name];
   if(buffer){const source=ctx.createBufferSource(),gain=ctx.createGain();source.buffer=buffer;gain.gain.value=volume;source.connect(gain).connect(ctx.destination);track(source);source.start();return;}
   // Local generated cues keep the free virtual-credit game audible even if optional audio files are absent.
   const tone=(hz:number,delay:number,duration:number,level:number,type:OscillatorType='sine',endHz=hz)=>{
     const o=ctx.createOscillator(),g=ctx.createGain(),t=now+delay;
     o.type=type;o.frequency.setValueAtTime(hz,t);o.frequency.exponentialRampToValueAtTime(endHz,t+duration);
     g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(Math.max(.0002,volume*level),t+.008);g.gain.exponentialRampToValueAtTime(.0001,t+duration);
     o.connect(g).connect(ctx.destination);track(o);o.start(t);o.stop(t+duration+.015);
   };
   if(name==='chip'){
     tone(1850,0,.065,.24,'triangle',1250);tone(2670,.025,.09,.17,'sine',1840);tone(3400,.052,.06,.08,'sine',2200);
   }else if(name==='countdown'){tone(880,0,.12,.34,'sine');}
   else if(name==='start'){tone(520,0,.15,.22,'triangle');tone(780,.14,.25,.22,'triangle');}
   else if(name==='stop'){tone(660,0,.15,.22,'triangle');tone(330,.14,.26,.22,'triangle');}
   else if(name==='card-reveal'){tone(970,0,.09,.16,'triangle',350);tone(490,.065,.12,.12,'triangle',190);}
   else {const notes=name==='dragon-win'?[392,494,587,784]:name==='tiger-win'?[440,554,659,880]:[440,660,440];notes.forEach((hz,i)=>tone(hz,i*.13,.24,.22,'triangle'));}
 };
 useEffect(()=>{
   let disposed=false;
   const names:RoundSound[]=['chip','countdown','start','stop','card-reveal','dragon-win','tiger-win','result'];
   const decode=(name:RoundSound,bytes:ArrayBuffer)=>{
     const ctx=context.current;if(!ctx||disposed)return;
     void ctx.decodeAudioData(bytes.slice(0)).then(buffer=>{if(!disposed)buffers.current[name]=buffer;}).catch(()=>{});
   };
   names.forEach(name=>{void fetch(dtAudioPath(name)).then(res=>{if(!res.ok||res.headers.get('content-type')?.includes('text/html'))throw Error('Audio unavailable');return res.arrayBuffer();}).then(bytes=>{if(disposed)return;pending.current[name]=bytes;decode(name,bytes);}).catch(()=>{});});
   const unlock=()=>{
     if(!context.current){
       const AudioCtor=window.AudioContext||(window as Window & {webkitAudioContext?:typeof AudioContext}).webkitAudioContext;
       if(!AudioCtor)return;
       try{context.current=new AudioCtor();}catch{return;}
       names.forEach(name=>{const bytes=pending.current[name];if(bytes)decode(name,bytes);});
     }
     if(context.current.state!=='running')void context.current.resume().catch(()=>{});
   };
   window.addEventListener('pointerdown',unlock,{passive:true,capture:true});
   window.addEventListener('click',unlock,true);
   window.addEventListener('keydown',unlock,true);
   return ()=>{disposed=true;window.removeEventListener('pointerdown',unlock,true);window.removeEventListener('click',unlock,true);window.removeEventListener('keydown',unlock,true);active.current.forEach(source=>{try{source.stop();}catch{}});active.current.clear();void context.current?.close().catch(()=>{});context.current=null;buffers.current={};pending.current={};};
 },[]);
 useEffect(()=>{if(!soundEnabled){active.current.forEach(source=>{try{source.stop();}catch{}});active.current.clear();}},[soundEnabled]);
 return play;
}
type PracticeBets=Record<Side,number>;
type PracticeChips=Record<Side,number[]>;
const emptyBets=():PracticeBets=>({Dragon:0,Tiger:0,Tie:0});
const emptyChips=():PracticeChips=>({Dragon:[],Tiger:[],Tie:[]});
const sumBets=(bets:PracticeBets)=>bets.Dragon+bets.Tiger+bets.Tie;
type PracticeLedger={balance:number;bets:PracticeBets;chips:PracticeChips;previous:PracticeBets;previousChips:PracticeChips;credit:number;settled:boolean};
const payoutFactor=(side:Side)=>side==='Tie'?9:2;
const demoSides=['Tie','Dragon','Tiger'] as const;
const demoValues=[1,5,10,20,50,100,500,2000] as const;
const DEMO_PLAYER_COUNT=12;
const TABLE_AVATAR_COUNT=6;
const tableSides:Side[]=['Tie','Tie','Dragon','Tiger','Dragon','Tiger'];
const demoPlayerSide=(index:number,round:number):Side=>index<TABLE_AVATAR_COUNT?tableSides[index]:demoSides[(index-TABLE_AVATAR_COUNT+round-1)%demoSides.length];
function demoChipSources(board:HTMLElement):DOMRect[]{
 const avatars=Array.from(board.querySelectorAll<HTMLElement>('.dt-profile .dt-svg'),el=>el.getBoundingClientRect());
 const lobby=board.querySelector<HTMLElement>('.dt-bottom [aria-label="Show simulated players"]')?.getBoundingClientRect();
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
type Card={rank:number;suit:string};
const markerOptions=[1,5,10,20,50,100,500,2000,5000,10000];
const markerColors=['#d77b36','#d63f76','#149963','#ad306c','#1689c5','#7840bd','#d42c2c','#13a9b6','#25214e','#1c486c'];
const emotes=['😎','🥺','😍','😭','🤭','😡','😈','😁','🤫','😅','😶','🙄'];
const magicItems=[['🍺','Mug'],['⏰','Clock'],['🎉','Party'],['🐔','Chicken'],['🔥','Flame'],['🪣','Bucket'],['👍','Thumbs up'],['🍅','Tomato'],['💥','Spark'],['🌹','Rose']];
function MarkerIcon({value,className=''}:{value:number;className?:string}){
 return value<=2000?<Art name={'chip-'+value} className={className}/>:<span className={'dt-marker-art '+className} style={{background:markerColors[markerOptions.indexOf(value)]}}>{value===10000?'10K':value}<small>CHIP</small></span>;
}

function Trend({history,onClose}:{history:Side[];onClose:()=>void}){
 const rounds=[...history].reverse();
 const counts={Dragon:0,Tiger:0,Tie:0}; rounds.forEach(side=>counts[side]++);
 const pct=(side:Side)=>rounds.length?Math.round(counts[side]*100/rounds.length):0;
 const columns:Side[][]=[]; rounds.forEach(side=>{const last=columns[columns.length-1];if(last&&last[0]===side&&last.length<6)last.push(side);else columns.push([side]);});
 const recentColumns=columns.slice(-14);
 const token=(side:Side|undefined,key:number|string,isNew=false)=><span key={key} className="dt-trend-token" data-side={side} title={side??'Empty'}>{side?<>{side==='Tie'?'=':side[0]}{isNew&&<em>NEW</em>}</>:null}</span>;
 return <section className="dt-trend" role="dialog" aria-label="Trend"><header>Trend<button onClick={onClose} aria-label="Close trend">×</button></header><div className="dt-trend-body">
 <div className="dt-trend-percent"><Art name={badges.Dragon}/><b>{pct('Dragon')}%</b><span>Last 50 rounds</span><b>{pct('Tiger')}%</b><Art name={badges.Tiger}/></div>
 <div className="dt-trend-recent">{rounds.slice(-12).map((side,i,a)=>token(side,i,i===a.length-1))}</div>
 <h3>Road</h3><div className="dt-trend-road">{Array.from({length:50},(_,i)=>token(rounds[i],i,i===rounds.length-1))}</div>
 <div className="dt-trend-streak">{Array.from({length:14},(_,col)=><div key={col}>{Array.from({length:6},(_,row)=>token(recentColumns[col]?.[row],row))}</div>)}</div>
 <div className="dt-trend-count"><span>D {counts.Dragon}</span><span>T {counts.Tiger}</span><span>TIE {counts.Tie}</span><span>Count {rounds.length}</span></div>
 <small>Completed rounds · past results do not predict future rounds.</small></div></section>;
}

function deal():[Card,Card] {
 const deck=Array.from({length:52},(_,i)=>({rank:i%13+1,suit:['♠','♥','♦','♣'][Math.floor(i/13)]}));
 const pick=(n:number)=>{const a=new Uint32Array(1);const limit=2**32-(2**32%n);do{crypto.getRandomValues(a)}while(a[0]>=limit);return a[0]%n;};
 return [deck.splice(pick(52),1)[0],deck[pick(51)]];
}
// Retiming the WebP's own frames is necessary: CSS cannot slow an animated WebP.
async function retimedBeast(side:'Dragon'|'Tiger',signal:AbortSignal,reduced:boolean):Promise<string>{
 const response=await fetch('/assets/dragon-tiger/Top-'+side+'.webp',{signal});
 if(!response.ok)throw new Error('Character artwork unavailable');
 const buffer=await response.arrayBuffer(),view=new DataView(buffer);
 const tag=(offset:number)=>String.fromCharCode(view.getUint8(offset),view.getUint8(offset+1),view.getUint8(offset+2),view.getUint8(offset+3));
 if(buffer.byteLength<12||tag(0)!=='RIFF'||tag(8)!=='WEBP')throw new Error('Invalid WebP');
 const frames:number[]=[];
 let animationOffset=-1;
 for(let offset=12;offset+8<=buffer.byteLength;){
   const size=view.getUint32(offset+4,true),next=offset+8+size+(size%2);
   if(next>buffer.byteLength)throw new Error('Truncated WebP');
   if(tag(offset)==='ANMF'&&size>=16)frames.push(offset+20);
   if(tag(offset)==='ANIM'&&size>=6)animationOffset=offset+8;
   offset=next;
 }
 if(!frames.length||animationOffset<0)throw new Error('Missing animated frames');
 // Continuous slow motion: spread all frames evenly across one second, with no idle hold.
 view.setUint16(animationOffset+4,reduced?1:0,true);
 if(reduced){
   frames.forEach(offset=>{view.setUint8(offset,255);view.setUint8(offset+1,255);view.setUint8(offset+2,255);});
   return URL.createObjectURL(new Blob([buffer],{type:'image/webp'}));
 }
 frames.forEach((offset,index)=>{
   const duration=Math.round((index+1)*1000/frames.length)-Math.round(index*1000/frames.length);
   view.setUint8(offset,duration&255);view.setUint8(offset+1,(duration>>8)&255);view.setUint8(offset+2,(duration>>16)&255);
 });
 // Offset Tiger by half a cycle, starting only on an independent full-canvas frame.
 // The supplied assets have sixteen frames, now at approximately 62.5 ms each; the midpoint is a full replacement.
 if(side==='Tiger'&&frames.length>1){
   const pivot=Math.floor(frames.length/2);
   const chunk=frames[pivot]-20, first=frames[0]-20;
   const u24=(offset:number)=>view.getUint8(offset)+256*view.getUint8(offset+1)+65536*view.getUint8(offset+2);
   const full=u24(chunk+8)===0&&u24(chunk+11)===0&&u24(chunk+14)===u24(first+14)&&u24(chunk+17)===u24(first+17)&&(view.getUint8(chunk+23)&2)!==0;
   const last=frames[frames.length-1]-20;
   const frameEnd=last+8+view.getUint32(last+4,true)+(view.getUint32(last+4,true)%2);
   if(full){
     const bytes=new Uint8Array(buffer),out=new Uint8Array(buffer.byteLength);
     out.set(bytes.subarray(0,first),0);
     out.set(bytes.subarray(chunk,frameEnd),first);
     out.set(bytes.subarray(first,chunk),first+frameEnd-chunk);
     out.set(bytes.subarray(frameEnd),frameEnd);
     return URL.createObjectURL(new Blob([out.buffer],{type:'image/webp'}));
   }
 }
 return URL.createObjectURL(new Blob([buffer],{type:'image/webp'}));
}
// Display decoded poses sequentially, one frame at a time over the 1-second cycle.
type BeastDecoder={
 tracks:{ready:Promise<unknown>;selectedTrack?:{frameCount:number}|null};
 decode(options:{frameIndex:number}):Promise<{image:VideoFrame}>;
 close():void;
};
function SmoothBeast({src,motion}:{src:string;motion:boolean}){
 const canvasRef=useRef<HTMLCanvasElement>(null);
 const [readySrc,setReadySrc]=useState('');
 useEffect(()=>{
   setReadySrc('');
   if(!motion||!src.startsWith('blob:'))return;
   const Decoder=(globalThis as unknown as {ImageDecoder?:new(options:{data:ArrayBuffer;type:string;preferAnimation:boolean})=>BeastDecoder}).ImageDecoder;
   if(!Decoder)return;
   const controller=new AbortController();
   const frames:ImageBitmap[]=[];
   let decoder:BeastDecoder|undefined,raf=0;
   const dispose=()=>{frames.splice(0).forEach(frame=>frame.close());};
   const run=async()=>{
     try{
       const response=await fetch(src,{signal:controller.signal});
       if(!response.ok)throw new Error('Animation unavailable');
       const data=await response.arrayBuffer();
       if(controller.signal.aborted)return;
       decoder=new Decoder({data,type:'image/webp',preferAnimation:true});
       await decoder.tracks.ready;
       const count=decoder.tracks.selectedTrack?.frameCount??0;
       if(count<2||count>64)throw new Error('Unsupported frame count');
       // Retain four evenly spaced source poses and display them individually.
       const poseCount=Math.min(count,4);
       for(let i=0;i<poseCount;i++){
         if(controller.signal.aborted)return;
         const decoded=await decoder.decode({frameIndex:Math.floor(i*count/poseCount)});
         try{
           const bitmap=await createImageBitmap(decoded.image);
           if(controller.signal.aborted){bitmap.close();return;}
           frames.push(bitmap);
         }finally{decoded.image.close();}
       }
       const canvas=canvasRef.current,ctx=canvas?.getContext('2d');
       if(controller.signal.aborted||!canvas||!ctx)return;
       canvas.width=frames[0].width;canvas.height=frames[0].height;
       // Render exactly one opaque source pose at a time, without crossfade or ghosting.
       let lastIndex=-1;
       const draw=(now:number)=>{
         if(controller.signal.aborted||!frames.length)return;
         const index=Math.floor(now/250)%frames.length;
         if(index!==lastIndex){
           ctx.globalAlpha=1;
           ctx.globalCompositeOperation='source-over';
           ctx.clearRect(0,0,canvas.width,canvas.height);
           ctx.drawImage(frames[index],0,0,canvas.width,canvas.height);
           lastIndex=index;
         }
         raf=requestAnimationFrame(draw);
       };
       draw(performance.now());
       setReadySrc(src);
     }catch{if(!controller.signal.aborted){dispose();setReadySrc('');}}
     finally{if(decoder){try{decoder.close();}catch{}decoder=undefined;}}
   };
   void run();
   return ()=>{controller.abort();cancelAnimationFrame(raf);if(decoder){try{decoder.close();}catch{}decoder=undefined;}dispose();};
 },[src,motion]);
 const smooth=motion&&readySrc===src;
 return <><img className={smooth?'dt-beast-native-hidden':''} src={src} alt="" draggable={false} decoding="async"/><canvas ref={canvasRef} className={'dt-beast-smooth'+(smooth?' dt-beast-smooth-active':'')} aria-hidden="true"/></>;
}
// Result-only sprite playback: 8 poses at 125 ms each, one second total.
const WIN_SPRITE_FRAMES=[0,2,4,6,9,11,13,15] as const;
const WIN_SPRITE_FRAME_MS=125;
type WinBeastSide='Dragon'|'Tiger';
function WinningBeast({side,motion}:{side:WinBeastSide|null;motion:boolean}){
 const canvasRef=useRef<HTMLCanvasElement>(null);
 const [sheets,setSheets]=useState<Partial<Record<WinBeastSide,HTMLImageElement>>>({});
 useEffect(()=>{
   let active=true;
   const images=(['Dragon','Tiger'] as const).map(name=>{
     const img=new Image();
     img.onload=()=>{if(active)setSheets(old=>({...old,[name]:img}));};
     img.src='/assets/dragon-tiger/'+name+'-Celebration-16.webp';
     return img;
   });
   return ()=>{active=false;images.forEach(img=>{img.onload=null;});};
 },[]);
 const sheet=side?sheets[side]:undefined;
 useEffect(()=>{
   const canvas=canvasRef.current;
   const ctx=canvas?.getContext('2d');
   if(!canvas||!ctx||!side||!sheet)return;
   const w=sheet.naturalWidth/4,h=sheet.naturalHeight/4;
   if(!Number.isInteger(w)||!Number.isInteger(h)||!w||!h)return;
   canvas.width=w;canvas.height=h;
   let timer:number|undefined;
   let index=0;
   const draw=(cell:number)=>{
     ctx.clearRect(0,0,w,h);
     ctx.drawImage(sheet,(cell%4)*w,Math.floor(cell/4)*h,w,h,0,0,w,h);
   };
   draw(motion?WIN_SPRITE_FRAMES[0]:WIN_SPRITE_FRAMES[WIN_SPRITE_FRAMES.length-1]);
   canvas.hidden=false;
   if(motion){
     // Each pose replaces the previous one, without crossfade or looping.
     timer=window.setInterval(()=>{
       index++;
       if(index>=WIN_SPRITE_FRAMES.length){canvas.hidden=true;window.clearInterval(timer);return;}
       draw(WIN_SPRITE_FRAMES[index]);
     },WIN_SPRITE_FRAME_MS);
   }else{
     timer=window.setTimeout(()=>{canvas.hidden=true;},WIN_SPRITE_FRAMES.length*WIN_SPRITE_FRAME_MS);
   }
   return ()=>{window.clearInterval(timer);window.clearTimeout(timer);canvas.hidden=true;ctx.clearRect(0,0,w,h);};
 },[side,sheet,motion]);
 return <canvas ref={canvasRef} className={'dt-win-sprite dt-'+(side??'Dragon').toLowerCase()+'-emerge'} hidden aria-hidden="true"/>;
}
export default function DragonTiger({onLobby,musicEnabled,onToggleMusic}:{onLobby:()=>void;musicEnabled:boolean;onToggleMusic:()=>void}){
 const [beastUrls,setBeastUrls]=useState<Partial<Record<'Dragon'|'Tiger',string>>>({});
 const [beastMotion,setBeastMotion]=useState(()=>!window.matchMedia('(prefers-reduced-motion: reduce)').matches);
 useEffect(()=>{
   const controller=new AbortController(),urls:string[]=[];
   const reduced=!beastMotion;
   setBeastUrls({});
   // Start both continuous, phase-offset images together.
   Promise.all((['Dragon','Tiger'] as const).map(async side=>{
     try{
       const url=await retimedBeast(side,controller.signal,reduced);
       if(controller.signal.aborted){URL.revokeObjectURL(url);return [side,''] as const;}
       urls.push(url);return [side,url] as const;
     }catch{return [side,''] as const;}
   })).then(entries=>{if(!controller.signal.aborted)setBeastUrls(Object.fromEntries(entries));});
   return ()=>{controller.abort();urls.forEach(url=>URL.revokeObjectURL(url));};
 },[beastMotion]);
 const [soundEnabled,setSoundEnabled]=useState(true);
 const playRoundSound=useRoundAudio(soundEnabled);
 const [photoReady,setPhotoReady]=useState(false);
 const [seconds,setSeconds]=useState(15);
 const [cards,setCards]=useState<[Card,Card]|null>(null);
 const [history,setHistory]=useState<Side[]>([]);
 const [score,setScore]=useState(0);
 // Session-only practice credits: never write to the shared wallet or withdrawal data.
 const [ledger,setLedger]=useState<PracticeLedger>(()=>({balance:Math.max(0,loadPersistedState().balance),bets:emptyBets(),chips:emptyChips(),previous:emptyBets(),previousChips:emptyChips(),credit:0,settled:false}));
 const ledgerRef=useRef(ledger);
 const updateLedger=(next:PracticeLedger)=>{ledgerRef.current=next;setLedger(next);};
 const practiceBalance=ledger.balance;
 const totalBet=sumBets(ledger.bets);
 const [betNotice,setBetNotice]=useState('');
 const [personalWin,setPersonalWin]=useState(false);
 const [marker,setMarker]=useState(1);
 const [markerSet,setMarkerSet]=useState<number[]>([1,5,10,20]);
 const [draftMarkers,setDraftMarkers]=useState<number[]>([1,5,10,20]);
 const [panel,setPanel]=useState<'jackpot'|'chips'|'emote'|'player'|'settings'|null>(null);
 const [selectedPlayer,setSelectedPlayer]=useState(1);
 const [emoteTab,setEmoteTab]=useState<'emoji'|'text'>('emoji');
 const [reaction,setReaction]=useState('');
 const openChips=()=>{setInfo(null);setDraftMarkers([...markerSet]);setPanel('chips');};
 const openPanel=(value:'jackpot'|'emote'|'player'|'settings')=>{setInfo(null);setPanel(value);};
 const showReaction=(value:string)=>{setReaction(value);setPanel(null);};
 useEffect(()=>{if(!reaction)return;const timer=window.setTimeout(()=>setReaction(''),1700);return()=>window.clearTimeout(timer);},[reaction]);
 useEffect(()=>{if(!panel)return;const close=(event:KeyboardEvent)=>{if(event.key==='Escape')setPanel(null);};window.addEventListener('keydown',close);return()=>window.removeEventListener('keydown',close);},[panel]);

 const [info,setInfo]=useState<'history'|'avatars'|'help'|null>(null);
 const [playerTab,setPlayerTab]=useState<'online'|'winner'>('online');
 const [profits,setProfits]=useState<Record<number,number>>({});
 const [profitBumps,setProfitBumps]=useState<Record<number,number>>({});
 const otherRoundGain=Object.entries(profitBumps).reduce((sum,[id,points])=>Number(id)>TABLE_AVATAR_COUNT?sum+points:sum,0);
 const choose=(side:Side)=>{
   if(phase!=='choose')return;
   const old=ledgerRef.current;
   if(old.settled||!Number.isFinite(marker)||marker<=0)return;
   if(old.balance<marker){setBetNotice('Not enough virtual credits');return;}
   setBetNotice('');
   playRoundSound('chip',.65);
   updateLedger({...old,balance:Math.round((old.balance-marker)*100)/100,bets:{...old.bets,[side]:old.bets[side]+marker},chips:{...old.chips,[side]:[...old.chips[side].slice(-11),marker]}});
 };
 const repeatBets=()=>{
   if(phase!=='choose')return;
   const old=ledgerRef.current,amount=sumBets(old.previous);
   if(old.settled||!amount)return;
   if(old.balance<amount){setBetNotice('Not enough virtual credits');return;}
   setBetNotice('');
   playRoundSound('chip',.65);
   const bets=emptyBets(),chips=emptyChips();
   for(const side of demoSides){bets[side]=old.bets[side]+old.previous[side];chips[side]=[...old.chips[side],...old.previousChips[side]].slice(-12);}
   updateLedger({...old,balance:Math.round((old.balance-amount)*100)/100,bets,chips});
 };
 const toggleInfo=(value:'history'|'avatars'|'help')=>setInfo(old=>old===value?null:value);
 useEffect(()=>{
   if(!info||info==='avatars'||info==='history'||!window.matchMedia('(max-width: 600px)').matches)return;
   const timer=window.setTimeout(()=>setInfo(null),2200);
   return ()=>window.clearTimeout(timer);
 },[info]);
 const [round,setRound]=useState(1);
 const [players,setPlayers]=useState(()=>Array.from({length:DEMO_PLAYER_COUNT},(_,index)=>({id:index+1,displayId:index+1,avatar:index%TABLE_AVATAR_COUNT+1})));
 const [arrivingPlayers,setArrivingPlayers]=useState<number[]>([]);
 useEffect(()=>{
   if(round<=1||(round-1)%4!==0)return;
   const cycle=(round-1)/4;
   // Choose exactly two distinct slots from all twelve simulated players.
   const first=1+Math.floor(Math.random()*DEMO_PLAYER_COUNT);
   const remaining=Array.from({length:DEMO_PLAYER_COUNT},(_,i)=>i+1).filter(id=>id!==first);
   const incomingIds=[first,remaining[Math.floor(Math.random()*remaining.length)]];
   const offsets=incomingIds.map(()=>1+Math.floor(Math.random()*(TABLE_AVATAR_COUNT-1)));
   setPlayers(current=>current.map(player=>{
     const i=incomingIds.indexOf(player.id);
     return i<0?player:{...player,displayId:DEMO_PLAYER_COUNT+(cycle-1)*2+i+1,avatar:((player.avatar-1+offsets[i])%TABLE_AVATAR_COUNT)+1};
   }));
   // Keep table slots stable for chip trajectories, but clear replaced identities' totals.
   setProfits(old=>{const next={...old};incomingIds.forEach(id=>delete next[id]);return next;});
   setProfitBumps(old=>{const next={...old};incomingIds.forEach(id=>delete next[id]);return next;});
   setArrivingPlayers(incomingIds);
   const timer=window.setTimeout(()=>setArrivingPlayers([]),900);
   return ()=>window.clearTimeout(timer);
 },[round]);
 const [phase,setPhase]=useState<'choose'|'deal'|'reveal'|'result'>('choose');
 const [roundBanner,setRoundBanner]=useState<'start'|'stop'|null>('start');
 useEffect(()=>{
   for(const name of ['start','stop']){const img=new Image();img.src='/assets/dragon-tiger/'+name+'-betting.webp';}
 },[]);
 useEffect(()=>{
   if(phase!=='choose'&&phase!=='deal'){setRoundBanner(null);return;}
   setRoundBanner(phase==='choose'?'start':'stop');
   const timer=window.setTimeout(()=>setRoundBanner(null),1600);
   return ()=>window.clearTimeout(timer);
 },[phase,round]);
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
 const tickMs=mobile?120:100;
 const landingTicks=Math.round(600/tickMs);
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
 const batch=1;
 for(let j=0;j<batch;j++){
 // One table avatar throw followed by two other demo avatar throws.
 const turn=tick-1;
 const group=Math.floor(turn/3);
 const slot=turn%3;
 const sourceIndex=slot===0?group%TABLE_AVATAR_COUNT:TABLE_AVATAR_COUNT+(group*2+slot-1)%(DEMO_PLAYER_COUNT-TABLE_AVATAR_COUNT);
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
   if(phase==='choose'){playRoundSound('start',.55);return;}
   if(phase==='deal'){playRoundSound('stop',.55);return;}
   if(phase==='reveal'){playRoundSound('card-reveal',.5);return;}
   if(phase==='result'&&winner){playRoundSound(winner==='Dragon'?'dragon-win':winner==='Tiger'?'tiger-win':'result',.6);}
 },[phase,round,winner]);
 useEffect(()=>{if(phase==='choose'&&seconds<=5&&seconds>0)playRoundSound('countdown',.45);},[phase,seconds]);
 const landedSum=demo.totals.Dragon+demo.totals.Tiger+demo.totals.Tie;
 const previousLanded=useRef(0);
 useEffect(()=>{if(phase==='choose'&&landedSum>previousLanded.current)playRoundSound('chip',.18);previousLanded.current=landedSum;},[phase,landedSum]);
 useEffect(()=>{
   if(phase!=='result'||!winner)return;
   const winners=players.filter((_,index)=>demoPlayerSide(index,round)===winner);
   const earned:Record<number,number>={};
   winners.forEach((player,index)=>{earned[player.id]=500+((round*317+index*809)%4500);});
   setProfits(old=>{const next={...old};Object.keys(earned).forEach(id=>{next[Number(id)]=(next[Number(id)]||0)+earned[Number(id)];});return next;});
   // Show demo result amounts after the initial result highlight, as in the reference.
   setProfitBumps({});
   const show=window.setTimeout(()=>setProfitBumps(earned),1900);
   const hide=window.setTimeout(()=>setProfitBumps({}),4300);
   return ()=>{window.clearTimeout(show);window.clearTimeout(hide);};
 },[phase,winner,round,players]);

 useEffect(()=>{
 const resultMs=6000;
 const id=window.setTimeout(()=>{
 if(phase==='choose'&&seconds>1){setSeconds(seconds-1);return;}
 if(phase==='choose'){setCards(deal());setPhase('deal');return;}
 if(phase==='deal'){setPhase('reveal');return;}
 if(phase==='reveal'){
   const old=ledgerRef.current;
   if(winner&&!old.settled){
     const credit=old.bets[winner]*payoutFactor(winner);
     updateLedger({...old,balance:Math.round((old.balance+credit)*100)/100,credit,settled:true,previous:old.bets,previousChips:old.chips});
     setHistory(h=>[winner,...h].slice(0,50));
     if(credit>0)setScore(n=>n+1);
   }
   setPhase('result');return;
 }
 const old=ledgerRef.current;
 updateLedger({...old,bets:emptyBets(),chips:emptyChips(),credit:0,settled:false});
 setBetNotice('');setRound(r=>r+1);setCards(null);setSeconds(15);setPhase('choose');
 },phase==='choose'?1000:phase==='deal'?2000:phase==='reveal'?1000:resultMs);
 return ()=>window.clearTimeout(id);
 },[phase,seconds,winner]);

 // Show the player's actual practice reward above the balance, synchronized with demo result amounts.
 useEffect(()=>{
   setPersonalWin(false);
   if(phase!=='result'||ledger.credit<=0)return;
   const show=window.setTimeout(()=>setPersonalWin(true),1900);
   const hide=window.setTimeout(()=>setPersonalWin(false),4300);
   return ()=>{window.clearTimeout(show);window.clearTimeout(hide);};
 },[phase,ledger.credit,round]);
 const visible=phase==='reveal'||phase==='result';
 const sides=['Dragon','Tiger'] as const;
 const topBeast=(side:'Dragon'|'Tiger')=>{const src=beastUrls[side];return src&&!src.endsWith('.svg')?<span className={'dt-actor dt-top-beast dt-top-'+side.toLowerCase()} data-motion={beastMotion?'on':'off'} aria-hidden="true"><SmoothBeast src={src} motion={beastMotion}/></span>:null;};
 return <main className="dt-screen"><style>{`
@keyframes dtFlip{from{transform:rotateY(90deg)}to{transform:rotateY(0)}}
.dt-panel{position:relative;isolation:isolate;overflow:hidden;transition:border-color .4s,box-shadow .4s}
.dt-panel-dragon{--dt-aura:#55d9ff;--dt-glow:#1778fc}
.dt-panel-tiger{--dt-aura:#ffca55;--dt-glow:#ff7425}
.dt-actor{position:relative;display:grid;place-items:center;width:clamp(68px,22vw,96px);height:clamp(68px,22vw,96px);margin:0 auto;isolation:isolate}
.dt-actor img{display:block;width:100%;height:auto;transform-origin:50% 65%;filter:drop-shadow(0 3px 5px #0009)}
.dt-panel[data-winner="true"]{border-color:var(--dt-aura)!important;animation:none}
.dt-panel[data-loser="true"] .dt-actor img{animation:none;opacity:.7;transform:scale(.94);filter:saturate(.65)}
.dt-victory{position:absolute;top:4px;left:50%;transform:translateX(-50%);font-size:10px;font-weight:900;letter-spacing:.18em;color:var(--dt-aura);white-space:nowrap;text-shadow:0 1px 5px #000;animation:none;pointer-events:none}
.dt-pick img{transition:transform .25s,filter .25s}
.dt-pick[aria-pressed="true"] img{transform:scale(1.12);filter:drop-shadow(0 0 5px #ffe7a0)}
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
.dt-combatant .dt-top-beast img{display:block!important;visibility:visible!important;opacity:1;width:100%;height:auto;max-width:none;}
.dt-combatant .dt-top-dragon{left:-22%}
.dt-combatant .dt-top-tiger{right:-22%}

/* The artwork contains its own retimed animation; avoid a second CSS movement. */
.dt-combatant .dt-top-beast img{animation:none;transform:none}
.dt-combatant .dt-top-beast .dt-beast-native-hidden{display:none!important}
.dt-combatant .dt-top-beast .dt-beast-smooth{display:none;width:100%;height:auto;max-width:none;object-fit:contain}
.dt-combatant .dt-top-beast .dt-beast-smooth-active{display:block}
.dt-photo .dt-combatant .dt-top-beast .dt-beast-smooth{max-height:100%}

/* A small, visible body gesture also works if the WebP decoder displays a still frame. */
.dt-combatant .dt-top-beast[data-motion=on][data-fallback=true]{animation:dtTopGesture 1s ease-in-out infinite;transform-origin:center 75%;--dt-gesture-x:5px;--dt-gesture-rotate:2deg}
.dt-combatant .dt-top-tiger[data-motion=on][data-fallback=true]{--dt-gesture-x:-5px;--dt-gesture-rotate:-2deg;animation-delay:-.5s}
@keyframes dtTopGesture{0%,100%{translate:0 0;rotate:0deg;scale:1}50%{translate:var(--dt-gesture-x) -4px;rotate:var(--dt-gesture-rotate);scale:1.025}}
.dt-motion-option{display:flex;justify-content:center;align-items:center;gap:7px;margin:8px 0;color:#fff4d1;cursor:pointer}
.dt-motion-option input{accent-color:#d9a43f}
@media(prefers-reduced-motion:reduce){.dt-combatant .dt-top-beast img{animation:none!important;transform:none}}

.dt-combatant .dt-card{position:relative;z-index:5}
.dt-combatant.dt-panel-tiger{flex-direction:row-reverse}
.dt-combatant .dt-actor img{filter:drop-shadow(0 0 8px var(--dt-aura))}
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
.dt-choice[data-winner=true]{animation:none}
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
.dt-choice.dt-panel-dragon[data-winner=true] .dt-actor{visibility:hidden}

/* Cinematic ice-dragon victory: depth, curling energy and a forward lunge. */
.dt-dragon-emerge{width:82%;z-index:8;perspective:700px}
.dt-choice.dt-panel-dragon[data-winner=true]{box-shadow:0 0 15px #51bcff,inset 0 0 30px #43adff}

/* Tiger-only victory overlay; its source panel remains clipped but the overlay is a sibling. */
.dt-tiger-emerge{position:absolute;left:72%;top:66%;width:82%;aspect-ratio:1;z-index:8;pointer-events:none;transform:translate(-50%,-50%);isolation:isolate;perspective:700px}
.dt-photo .dt-tiger-emerge{top:62.2%;left:72.35%}
.dt-choice.dt-panel-tiger[data-winner=true] .dt-actor{visibility:hidden}
.dt-choice.dt-panel-tiger[data-winner=true]{box-shadow:0 0 15px #ffb547,inset 0 0 30px #ff9500}

/* Tiger emerges from the right panel into the center foreground. */
.dt-tiger-emerge{width:88%;z-index:30;overflow:visible}
.dt-photo .dt-tiger-emerge{left:72.35%;top:65%}
/* One transparent result canvas on both board layouts. */
.dt-win-sprite{display:block;width:68%;height:auto;max-width:390px;z-index:30;pointer-events:none}
.dt-win-sprite[hidden]{display:none}
.dt-win-sprite.dt-dragon-emerge{left:35%}
.dt-win-sprite.dt-tiger-emerge{left:65%}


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
.dt-bottom{display:grid;grid-template-columns:1fr 1fr 2fr 1fr}
.dt-photo .dt-bottom{top:86.8%;left:3%;right:3%;height:7%;z-index:9;display:grid;grid-template-columns:1fr 1fr 2fr 1fr;gap:4px}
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
.dt-player-amount{font-weight:900;color:#ffd83d;white-space:nowrap;font-size:clamp(11px,3.3cqw,16px);display:flex;flex-direction:column;align-items:flex-end;gap:3px}
.dt-player-amount small{font-size:.75em;color:#f9e9c7;font-weight:600}
.dt-other-gain{color:#ffdf55;font-size:1em;font-weight:900;animation:dtOtherGain 2.4s ease-out both;font-variant-numeric:tabular-nums}
.dt-bottom .dt-other-player-btn{position:relative;overflow:visible}
.dt-other-player-btn[data-gain=true] .dt-svg{filter:drop-shadow(0 0 5px #ffd94c);animation:dtOtherIconGlow 2.4s ease-out both}
.dt-other-total{position:absolute;left:50%;bottom:100%;transform:translateX(-50%);white-space:nowrap;pointer-events:none;color:#ffdf55;font-weight:900;font-size:clamp(11px,3.7cqw,19px);line-height:1.1;text-shadow:0 1px 2px #291400,0 0 4px #925400;z-index:2;text-align:center;animation:dtOtherGain 2.4s ease-out both}
.dt-other-total small{display:block;color:#fff2bd;font-size:.58em}
@keyframes dtOtherGain{0%{opacity:0}12%,85%{opacity:1}100%{opacity:0}}
@keyframes dtOtherIconGlow{0%,100%{filter:none}20%,70%{filter:drop-shadow(0 0 6px #ffd94c) drop-shadow(0 0 10px #ffbc29)}}
@media(prefers-reduced-motion:reduce){.dt-other-gain,.dt-other-total,.dt-other-player-btn[data-gain=true] .dt-svg{animation:none}}
.dt-profit-bump{position:absolute;top:-9%;left:50%;color:#ffdf55;font-size:clamp(11px,4.3cqw,21px);line-height:1;font-weight:900;text-shadow:0 1px 2px #3d2100,0 0 3px #8a4a00;white-space:nowrap;animation:dtProfitPop 2.4s ease-out both;z-index:12;pointer-events:none;font-variant-numeric:tabular-nums}
@keyframes dtProfitPop{0%{opacity:0;transform:translate(-50%,5px) scale(.9)}12%,85%{opacity:1;transform:translate(-50%,-3px) scale(1)}100%{opacity:0;transform:translate(-50%,-8px) scale(1)}}
.dt-info{position:absolute;left:9%;right:9%;top:79%;z-index:15;border:1px solid #e7b76a;border-radius:10px;background:#160f29f5;color:#fff2ce;padding:9px 12px;font-size:clamp(11px,3cqw,15px);box-shadow:0 4px 12px #0009}
.dt-info button{float:right;background:none;border:0;color:#fff;font-size:17px;cursor:pointer}

/* Animated WebP demo chips; their counters increment only when they arrive. */
.dt-demo-flight-layer{position:absolute;inset:0;pointer-events:none;z-index:7;overflow:hidden}
.dt-demo-flight{position:absolute;width:7%;max-width:42px;aspect-ratio:1;transform:translate(-50%,-50%);animation:dtDemoFly .6s cubic-bezier(.22,.66,.38,1) both;filter:drop-shadow(0 2px 3px #0009)}
.dt-demo-flight .dt-svg,.dt-demo-pile-chip .dt-svg{width:100%;height:100%;object-fit:contain;clip-path:circle(47%)}
.dt-demo-pile{position:absolute;inset:0;pointer-events:none;z-index:2;overflow:hidden}
.dt-demo-pile-chip{position:absolute;width:17%;max-width:35px;aspect-ratio:1;transform:translate(-50%,-50%) rotate(var(--dt-chip-rot));animation:dtDemoLand .18s ease-out both;filter:drop-shadow(0 1px 2px #000b)}
.dt-panel-tie .dt-demo-pile-chip{width:7.5%}
.dt-choice-count{position:relative;z-index:4;font-size:clamp(11px,3.1vw,18px)}
.dt-photo .dt-choice-count{font-size:clamp(10px,3.4cqw,18px)}
.dt-demo-count-label{font-size:.66em;color:#fff9dd;margin-right:3px;white-space:nowrap}
.dt-profile-enter{animation:dtPlayerJoin .8s cubic-bezier(.18,.72,.3,1) both}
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
  .dt-photo .dt-demo-flight { animation-duration: .6s; }
}






/* Keep mobile demo rewards readable and animate the top beasts gently without expensive filters. */
@keyframes dtMobileProfitPop {
  0% { opacity:0; transform:translate3d(0,6px,0) scale(.9); }
  12% { opacity:1; transform:translate3d(0,-2px,0) scale(1); }
  72% { opacity:1; transform:translate3d(0,-10px,0) scale(1); }
  100% { opacity:0; transform:translate3d(0,-22px,0) scale(1); }
}
@media (prefers-reduced-motion:reduce) {
  .dt-profit-bump { animation:none!important; opacity:1; transform:translate(-50%,-3px); }
}
@media (pointer: coarse), (max-width: 600px) {
  .dt-demo-flight { animation-duration:.6s; }
  .dt-profit-bump { animation:dtProfitPop 2.4s ease-out both; will-change:transform,opacity; }
  .dt-photo .dt-combatant .dt-top-beast,
  .dt-photo .dt-combatant .dt-top-beast img { filter:none; }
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
    animation: dtMobileFlight .6s cubic-bezier(.18,.62,.32,1) both;
    filter: none;
  }
  @keyframes dtMobileFlight {
    0% { left: var(--dt-sx); top: var(--dt-sy); opacity: .9; transform: translate(-50%, -50%) rotate(-25deg) scale(.65); }
    42% { left: var(--dt-mx); top: var(--dt-my); opacity: 1; transform: translate(-50%, -50%) rotate(145deg) scale(1.15); }
    100% { left: var(--dt-ex); top: var(--dt-ey); opacity: 1; transform: translate(-50%, -50%) rotate(var(--dt-chip-rot)) scale(.95); }
  }
  .dt-photo .dt-demo-pile-chip { width: 20%; max-width: 39px; filter: none; }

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

.dt-trend{position:absolute;z-index:60;left:4%;right:4%;top:18%;max-height:69%;overflow:auto;background:#191e2b;border:3px solid #343b4c;border-radius:9px;color:#fff;box-shadow:0 8px 30px #0009}
.dt-trend header{position:sticky;top:0;z-index:2;background:#12131c;text-align:center;font-size:clamp(20px,6vw,32px);font-weight:900;padding:9px}
.dt-trend header button{position:absolute;right:10px;top:5px;border:1px solid white;border-radius:50%;background:none;color:white;font-size:25px;width:34px;height:34px;line-height:25px}
.dt-trend-body{padding:8px;display:grid;gap:9px}
.dt-trend-percent{display:flex;align-items:center;justify-content:space-around;gap:3px;background:linear-gradient(90deg,#4148b9 50%,#b77b42 50%);padding:8px 3px;border-radius:6px;font-size:clamp(11px,3.4vw,20px);font-weight:800}
.dt-trend-percent img{width:11%;height:auto}
.dt-trend-recent,.dt-trend-road,.dt-trend-streak{display:grid;gap:4px;background:#292f40;padding:6px;border-radius:5px}
.dt-trend-recent{grid-template-columns:repeat(12,minmax(0,1fr));min-height:30px}
.dt-trend-road{grid-template-columns:repeat(10,minmax(0,1fr))}
.dt-trend-streak{grid-template-columns:repeat(14,minmax(0,1fr));gap:3px}
.dt-trend-streak>div{display:grid;gap:3px}
.dt-trend-token{position:relative;display:grid;place-items:center;aspect-ratio:1;background:#171d29;border-radius:30%;font-size:clamp(9px,3vw,18px);font-weight:900;color:white;min-width:0}
.dt-trend-token[data-side=Dragon]{background:linear-gradient(#8295f5,#4146bd);border:2px solid #9da9f1}
.dt-trend-token[data-side=Tiger]{background:linear-gradient(#e8b578,#a76a31);border:2px solid #edc695}
.dt-trend-token[data-side=Tie]{background:#398d24;border:2px solid #a6e68b}
.dt-trend-token em{position:absolute;bottom:-3px;right:-2px;background:#e53a18;color:#ffed85;font-size:7px;font-style:normal;z-index:1}
.dt-trend h3{margin:0;text-align:center;color:#ffe17a}
.dt-trend-count{display:grid;grid-template-columns:repeat(4,1fr);gap:4px;font-size:clamp(10px,3vw,16px);font-weight:800;text-align:center}
.dt-trend-count span{background:#292f40;padding:6px 2px;border-radius:4px;color:#9aaaff}
.dt-trend-count span:nth-child(2){color:#e6b278}.dt-trend-count span:nth-child(3){color:#91dc59}.dt-trend-count span:nth-child(4){color:#d9a08b}
.dt-trend-body>small{font-size:10px;color:#b9c1d1;text-align:center}
.dt-profile{pointer-events:auto;border:0;background:none;padding:0;color:inherit;cursor:pointer;font:inherit}
.dt-marker-art{display:grid;place-content:center;text-align:center;width:100%;aspect-ratio:1;border:4px dashed #f6db9f;border-radius:50%;box-shadow:inset 0 0 0 3px #ffffff50,0 2px 4px #000a;color:white;font-size:clamp(11px,3.5vw,20px);font-weight:900;line-height:1}
.dt-marker-art small{font-size:.52em;letter-spacing:.08em}
.dt-pop-shade{position:absolute;inset:0;display:grid;place-items:center;background:#000b;z-index:70;padding:4%;overflow:hidden}
.dt-pop{width:100%;max-height:92%;overflow:auto;background:#292f40;border:3px solid #404858;border-radius:10px;color:#fff;box-shadow:0 9px 35px #0009}
.dt-pop header{position:sticky;top:0;z-index:1;background:#151823;padding:13px 42px;text-align:center;font-size:clamp(16px,5vw,26px);font-weight:900}
.dt-pop header button{position:absolute;right:10px;top:8px;width:32px;height:32px;border:1px solid white;border-radius:50%;font-size:25px;line-height:26px;background:none;color:white;cursor:pointer}
.dt-pop-content{background:#1b202e;margin:8px;padding:12px;display:grid;gap:14px;border-radius:7px;text-align:center}
.dt-pop-content p,.dt-pop-content h3{margin:0}.dt-pop-content strong{color:#ffdf6d}
.dt-pop-content>small{font-size:11px;color:#bec7d7}
.dt-pop-chips{display:flex;flex-wrap:wrap;justify-content:center;gap:8px}
.dt-pop-chips button{width:calc(25% - 6px);aspect-ratio:1;min-width:0;background:#242b3a;border:1px solid #98612d;border-radius:8px;padding:4px;cursor:pointer}
.dt-pop-chips button[aria-pressed=true]{border:2px solid #ffdf65;box-shadow:0 0 9px #ffce4d}
.dt-pop-chips .dt-svg{width:100%;height:100%;object-fit:contain}
.dt-pop-confirm{justify-self:center;width:58%;border:0;border-radius:5px;padding:10px;background:#f2d478;color:#221b16;font-size:20px;cursor:pointer}
.dt-pop-confirm:disabled{background:#a6a6a6;opacity:.75;cursor:default}
.dt-pop-emotes,.dt-pop-magic{display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:8px}
.dt-pop-emotes button{border:0;background:none;font-size:clamp(23px,8vw,43px);padding:4px 0;cursor:pointer}
.dt-pop-emotes .dt-pop-phrase{font-size:13px;background:#343e51;color:#fff;border-radius:7px;grid-column:span 2;padding:9px}
.dt-pop-tabs{display:grid;grid-template-columns:1fr 1fr;gap:10px}
.dt-pop-tabs button{border:0;border-radius:6px;color:#fff;background:#65606c;padding:12px;font-weight:800}
.dt-pop-tabs button[aria-pressed=true]{background:linear-gradient(#ffd752,#e66b15)}
.dt-pop-profile{display:flex;align-items:center;gap:8px;text-align:left;border-bottom:1px solid #4b5365;padding-bottom:15px;font-size:13px}
.dt-pop-profile img{width:19%;max-width:70px}
.dt-pop-profile div{flex:1;min-width:0}.dt-pop-profile div small{display:block;color:#b7bfd1;margin-top:5px}.dt-pop-profile>span{color:#ffdf6d;white-space:nowrap}
.dt-pop-magic button{display:grid;justify-items:center;gap:1px;padding:7px 0;background:#454f68;border:1px solid #697590;border-radius:7px;color:#ffe58c;cursor:pointer}
.dt-pop-magic button span{font-size:clamp(22px,7vw,39px)}.dt-pop-magic small{font-size:11px}
.dt-pop-jackpot{background:#524780;border-color:#e9c96a}.dt-pop-jackpot .dt-pop-content{background:#49416c}
.dt-pop-jack-head{display:grid;grid-template-columns:1fr 1fr;gap:8px}.dt-pop-jack-head div,.dt-pop-hands div{background:#28233e;border:1px solid #8d7fae;border-radius:8px;padding:8px;display:grid;gap:5px}.dt-pop-jack-head b{color:#ffe06c}
.dt-pop-card-area{background:#201b3b;border-radius:10px;overflow:hidden;padding-bottom:10px}.dt-pop-card-area>b{display:block;background:#8175d0;padding:5px}.dt-pop-card-area>div{display:flex;justify-content:center;gap:6px;padding-top:9px}
.dt-pop-card-area span{display:grid;place-items:center;width:21%;aspect-ratio:.72;background:#fff6df;color:#282031;border-radius:6px;font-size:clamp(16px,5vw,27px);font-weight:900}.dt-pop-card-area span[data-back=true]{background:linear-gradient(135deg,#b16d2e,#f5ca78,#ac6429);border:2px solid #fff4d0;color:#fff4d0}
.dt-pop-hands{display:grid;grid-template-columns:repeat(3,1fr);gap:6px;font-size:12px}.dt-pop-hands div b{color:#fce184}.dt-pop-hands div span{white-space:nowrap;font-size:11px}
.dt-local-reaction{position:absolute;z-index:65;top:47%;left:50%;transform:translate(-50%,-50%);border-radius:14px;background:#1b2034e8;color:white;padding:14px;font-size:clamp(24px,8vw,48px);pointer-events:none;animation:dtReaction 1.7s ease both;white-space:nowrap}
@keyframes dtReaction{0%{opacity:0;transform:translate(-50%,-25%) scale(.8)}20%,75%{opacity:1;transform:translate(-50%,-50%) scale(1)}100%{opacity:0;transform:translate(-50%,-75%)}}
@media(prefers-reduced-motion:reduce){.dt-local-reaction{animation:none}}
/* Round transition artwork: transparent overlay, never intercepts prediction controls. */
.dt-round-banner{position:absolute;left:50%;top:38%;width:62%;max-width:340px;height:auto;z-index:12;pointer-events:none;user-select:none;transform:translate(-50%,-50%);filter:drop-shadow(0 3px 3px #0009);animation:dtRoundBannerIn .18s ease-out both}
.dt-photo .dt-round-banner{top:53.6%;width:60%;max-width:330px}
@media (max-width:600px){.dt-photo .dt-round-banner{width:58%;max-width:315px}}
@keyframes dtRoundBannerIn{from{opacity:0;transform:translate(-50%,-50%) scale(.92)}to{opacity:1;transform:translate(-50%,-50%) scale(1)}}
@media(prefers-reduced-motion:reduce){.dt-round-banner{animation:none}}

.dt-bottom .dt-practice-balance{min-width:0;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:2px;line-height:1.05;overflow:hidden;padding:4px 7px;background:#2d101b;border-radius:24px;color:#ffe480;font-variant-numeric:tabular-nums}
.dt-practice-balance small{font-size:clamp(8px,1.9vw,10px);letter-spacing:.06em;color:#ffe3b6}
.dt-practice-balance b{font-size:clamp(13px,3.7vw,19px);max-width:100%;overflow:hidden;text-overflow:ellipsis}
.dt-settings-options{display:grid;gap:10px;text-align:left}
.dt-settings-row,.dt-settings-rules{display:flex;align-items:center;justify-content:space-between;gap:12px;padding:12px;background:#292f40;border:1px solid #485164;border-radius:8px;color:#fff}
.dt-settings-row input{width:22px;height:22px;accent-color:#d9a43f}
.dt-settings-rules{display:block}.dt-settings-rules summary{cursor:pointer;font-weight:700}.dt-settings-rules p{margin-top:10px;line-height:1.5}
.dt-settings-options>small{color:#bec7d7;font-size:11px;line-height:1.4}
/* Reference footer: four upper controls, centered balance, and a full-width marker strip. */
.dt-board .dt-bottom{grid-template-columns:minmax(0,1fr) minmax(0,1fr) minmax(0,1.5fr) minmax(0,2fr);gap:0;align-items:end;justify-items:center;padding:0 2%;border:0;background:transparent;isolation:isolate}
.dt-board .dt-bottom>.dt-svg-btn{width:76%;max-width:60px;min-width:0;aspect-ratio:1;align-self:end}
.dt-board .dt-bottom>.dt-svg-btn:first-child{width:88%;max-width:70px;aspect-ratio:auto}
.dt-board .dt-bottom>.dt-svg-btn .dt-svg{width:100%;height:100%;object-fit:contain}
.dt-board .dt-bottom .dt-practice-balance{position:relative;align-self:end;width:100%;min-height:34px;margin-bottom:2px;border:1px solid #965f52;background:#301b26;box-shadow:none;z-index:1;gap:1px;padding:3px 4px}
.dt-board .dt-practice-balance small{font-size:clamp(7px,1.7vw,9px);line-height:1;letter-spacing:.02em}
.dt-board .dt-practice-balance b{font-size:clamp(12px,3.2vw,17px);line-height:1.1}
.dt-board .dt-toolbar{position:relative;display:grid;grid-template-columns:repeat(5,minmax(0,1fr));align-items:center;gap:0;padding:3px 1% max(3px,env(safe-area-inset-bottom));border-top:2px solid #b78365;background:linear-gradient(180deg,#70434b,#48232e);isolation:isolate}
.dt-board .dt-toolbar::before{content:"";position:absolute;left:36%;right:36%;top:-22px;height:23px;border:2px solid #b78365;border-bottom:0;border-radius:26px 26px 0 0;background:#70434b;z-index:-1;pointer-events:none}
.dt-board .dt-toolbar>.dt-svg-btn{width:88%;height:auto;max-width:82px;min-width:0;aspect-ratio:1;justify-self:center}
.dt-board .dt-toolbar>.dt-svg-btn .dt-svg{width:100%;height:100%;object-fit:contain}
.dt-board .dt-toolbar>.dt-svg-btn:last-child .dt-svg{clip-path:none}
.dt-board.dt-photo .dt-bottom{position:absolute;top:auto;bottom:8.35%;left:0;right:0;height:6.2%;z-index:11}
.dt-board.dt-photo .dt-bottom>.dt-svg-btn{height:96%;width:auto;max-width:82%;max-height:100%}
.dt-board.dt-photo .dt-bottom>.dt-svg-btn:first-child{height:100%;max-width:86%}
.dt-board.dt-photo .dt-toolbar{position:absolute;top:auto;bottom:0;left:0;right:0;height:8.35%;padding:2px 1%;z-index:10}
.dt-board.dt-photo .dt-toolbar>.dt-svg-btn{height:100%;width:auto;max-width:92%;max-height:100%}
@media(max-width:360px){.dt-board .dt-bottom .dt-practice-balance{min-height:28px;padding:2px}.dt-board .dt-practice-balance b{font-size:11px}}
/* Personal practice reward stays outside the clipped balance pill. */
.dt-board .dt-bottom .dt-balance-wrap{position:relative;width:100%;min-width:0;align-self:end;overflow:visible}
.dt-board .dt-balance-wrap .dt-practice-balance{margin-bottom:2px}
.dt-personal-win{position:absolute;bottom:100%;left:50%;z-index:20;pointer-events:none;white-space:nowrap;color:#ffdf55;font-weight:900;font-size:clamp(16px,5vw,25px);line-height:1.15;text-shadow:0 2px 3px #321b00,0 0 6px #a96700;animation:dtPersonalReward 2.4s ease-out both;font-variant-numeric:tabular-nums}
.dt-personal-win small{font-size:.65em}
@keyframes dtPersonalReward{0%{opacity:0;transform:translate(-50%,4px)}12%{opacity:1;transform:translate(-50%,-4px)}78%{opacity:1;transform:translate(-50%,-14px)}100%{opacity:0;transform:translate(-50%,-23px)}}
@media(prefers-reduced-motion:reduce){.dt-personal-win{animation:none;transform:translate(-50%,-5px)}}
.dt-pile-pair{display:contents}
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
 <header className="dt-topbar"><button className="dt-svg-btn" aria-label="Return to lobby" onClick={onLobby}><Art name="menu"/></button><div className="dt-brand">DRAGON TIGER<span className="dt-demo-label">VIRTUAL CREDITS · SIMULATED PLAYERS</span></div><button className="dt-svg-btn" aria-label="Open game settings" onClick={()=>openPanel('settings')}><Art name="settings"/></button></header>
 <div className="dt-arena">
 {!photoReady && <svg className="dt-roof" viewBox="0 0 450 90" preserveAspectRatio="none" aria-hidden="true"><path d="M0 48Q106 53 225 3Q344 53 450 48V82H0Z" fill="#172f8a" stroke="#eaa84a" strokeWidth="4"/>{Array.from({length:27},(_,i)=><circle key={i} cx={9+i*16.6} cy="75" r="8" fill="#25459e" stroke="#5075ca" strokeWidth="2"/>)}<path d="M137 45Q225 14 313 45L303 66Q225 52 147 66Z" fill="#742b43" stroke="#f3ad4a" strokeWidth="3"/><path d="M0 85H450" stroke="#e69c47" strokeWidth="5"/></svg>}
 {sides.map((side,i)=><div key={side} className={'dt-combatant dt-panel-'+side.toLowerCase()} data-winner={phase==='result'&&winner===side} style={{gridColumn:i===0?1:3,gridRow:1}}>{topBeast(side)}<div className="dt-card" key={visible?'face':'back'} data-face={visible} data-red={visible&&!!cards&&['♥','♦'].includes(cards[i].suit)} data-winning={phase==='result'&&winner===side} aria-label={visible&&cards?side+' card '+cards[i].rank+cards[i].suit:side+' face-down card'}>{visible&&cards?(cards[i].rank===10&&cards[i].suit==='♦'&&phase==='result'&&winner===side?<Art name="card-10-diamonds" className="dt-card-art"/>:cards[i].rank===9&&cards[i].suit==='♥'?<Art name="card-9-hearts" className="dt-card-art"/>:<><small>{['A','2','3','4','5','6','7','8','9','10','J','Q','K'][cards[i].rank-1]}</small>{cards[i].suit}</>):'◆'}</div></div>)}
 <span className="dt-vs" style={{gridColumn:2,gridRow:1}}><Art name="vs"/></span></div>
 
 <div className="dt-strip" aria-live="polite">{phase==='choose'?'Choose a side · '+seconds+'s':phase==='deal'?'Dealing cards…':phase==='reveal'?'Showdown…':winner+' wins!'}</div>
 <div className="dt-history" aria-label="Recent rounds">{history.length?history.slice(0,12).map((side,i)=><span className="dt-result-chip" key={i} data-side={side} title={side}><Art name={badges[side]}/></span>):<span className="dt-history-label">No rounds yet</span>}<button className="dt-svg-btn" onClick={()=>toggleInfo('history')} aria-label="View round history"><Art name="history"/></button></div>
 <div className="dt-choices">{(['Tie','Dragon','Tiger'] as const).map(side=><button key={side} type="button" className={'dt-choice dt-panel dt-panel-'+side.toLowerCase()} data-phase={phase} data-winner={phase==='result'&&winner===side} data-loser={phase==='result'&&winner!==side} disabled={phase!=='choose'} aria-pressed={ledger.bets[side]>0} onClick={()=>choose(side)}>
 <span className="dt-choice-count" aria-label={'Simulated chip credits '+(demo.round===round?demo.totals[side]:0)}><span>{(demo.round===round?demo.totals[side]:0).toLocaleString('en-IN')}</span></span><span className="dt-choice-middle"><span className="dt-choice-name">{side}</span><span className="dt-choice-sub" aria-label={'Reference ratio '+(side==='Tie'?'1:9':'1:2')}>{side==='Tie'?'1:9':'1:2'}</span></span><span className="dt-choice-foot" aria-label={side+' selected credits '+ledger.bets[side]}>{ledger.bets[side].toLocaleString('en-IN')}</span><span className="dt-demo-pile" aria-hidden="true">{Array.from({length:Math.max(ledger.chips[side].length,demo.round===round?demo.landed[side].length:0)},(_,i)=>{
 const other=demo.round===round?demo.landed[side][i]:undefined;
 const value=ledger.chips[side][i];
 const seed=(i+1)*37+(side==='Dragon'?11:side==='Tiger'?23:7);
 const x=side==='Tie'?(i%2===0?20+seed%15:65+seed%15):31+seed%39;
 const y=side==='Tie'?44+seed%15:32+seed%27;
 return <span key={i} className="dt-pile-pair">{other&&<span className="dt-demo-pile-chip" key={other.id} style={{left:other.x+'%',top:other.y+'%','--dt-chip-rot':other.rotation+'deg'} as CSSProperties}><Art name={'chip-'+other.value}/></span>}{value!==undefined&&<span className="dt-demo-pile-chip" key={'own-'+round+'-'+i+'-'+value} style={{left:x+'%',top:y+'%','--dt-chip-rot':(seed%70-35)+'deg'} as CSSProperties}><MarkerIcon value={value}/></span>}</span>;
 })}</span></button>)}
 {roundBanner&&<img key={round+'-'+roundBanner} className="dt-round-banner" src={'/assets/dragon-tiger/'+roundBanner+'-betting.webp'} alt={roundBanner==='start'?'Start Betting':'Stop Betting'} draggable={false}/>}
 </div>
 <WinningBeast side={phase==='result'&&(winner==='Dragon'||winner==='Tiger')?winner:null} motion={beastMotion}/>
 <div className="dt-profiles" aria-label="Simulated players">{players.slice(0,TABLE_AVATAR_COUNT).map(player=><button type="button" className={'dt-profile'+(arrivingPlayers.includes(player.id)?' dt-profile-enter':'')} key={player.id} aria-label={'Simulated player '+player.displayId+' information'} onClick={()=>{setSelectedPlayer(player.id);openPanel('player');}}><Art name={'avatar-'+player.avatar}/><small>Player {player.displayId}</small>{profitBumps[player.id]&&<b className="dt-profit-bump" aria-label={'Credits gained '+profitBumps[player.id]}>+{profitBumps[player.id]}</b>}</button>)}</div>
 <div className={'dt-demo-flight-layer'+(info==='avatars'?' dt-demo-flight-front':'')} aria-hidden="true">{demo.round===round&&demo.flying.map(chip=><span className="dt-demo-flight" key={chip.id} style={{'--dt-sx':chip.sx+'%','--dt-sy':chip.sy+'%','--dt-dx':(chip.ex-chip.sx)+'cqw','--dt-dy':(chip.ey-chip.sy)+'cqh','--dt-fx':((chip.ex-chip.sx)*.5)+'cqw','--dt-fy':((chip.ey-chip.sy)*.5+5)+'cqh','--dt-ex':chip.ex+'%','--dt-ey':chip.ey+'%','--dt-mx':((chip.sx+chip.ex)/2)+'%','--dt-my':(Math.min(chip.sy,chip.ey)-5)+'%','--dt-chip-rot':chip.rotation+'deg'} as CSSProperties}><Art name={'chip-'+chip.value}/></span>)}</div>
 <div className="dt-period">Round <strong>{round}</strong> · {betNotice|| (phase==='result'?(totalBet?('Net: '+(ledger.credit-totalBet>=0?'+':'')+(ledger.credit-totalBet).toLocaleString('en-IN')):'No prediction this round.'):totalBet?'Selected: '+totalBet.toLocaleString('en-IN'):'Pick Dragon, Tiger or Tie.')}</div>
 <div className="dt-landscape-space"/>
 <footer className="dt-bottom"><button className="dt-svg-btn" onClick={()=>openPanel('jackpot')} aria-label="Jackpot card examples"><Art name="jackpot"/></button><button className="dt-svg-btn" onClick={()=>openPanel('emote')} aria-label="Open emotes"><Art name="chat"/></button><div className="dt-balance-wrap">{personalWin&&phase==='result'&&ledger.credit>0&&<span key={round} className="dt-personal-win" role="status" aria-label={'Virtual credit returned '+ledger.credit}>+{ledger.credit.toLocaleString('en-IN')}</span>}<span className="dt-score dt-practice-balance" aria-label={'Virtual balance '+practiceBalance+' virtual credits'}><small>Balance</small><b>{practiceBalance.toLocaleString('en-IN',{minimumFractionDigits:2,maximumFractionDigits:2})}</b></span></div><button className="dt-svg-btn dt-other-player-btn" data-gain={otherRoundGain>0} onClick={()=>{setPlayerTab('online');setInfo('avatars');}} aria-label="Show simulated players"><Art name="players"/>{otherRoundGain>0&&<span className="dt-other-total" role="status">+{otherRoundGain.toLocaleString('en-IN')}</span>}</button></footer>
 <div className="dt-toolbar" aria-label="Decorative prediction markers">{markerSet.map(value=><button className="dt-svg-btn" key={value} type="button" aria-label={'Choose marker '+value+' (visual only)'} aria-pressed={marker===value} onClick={()=>setMarker(value)} onContextMenu={event=>{event.preventDefault();openChips();}}><MarkerIcon value={value}/></button>)}<button className="dt-svg-btn" type="button" disabled={phase!=='choose'||sumBets(ledger.previous)===0} aria-label="Repeat previous selections" onClick={repeatBets}><Art name="rebet"/></button></div>
 {info==='avatars'?<section className="dt-player-modal" aria-label="Simulated players"><button className="dt-player-close" aria-label="Close players" onClick={()=>setInfo(null)}>×</button><div className="dt-player-modal-tabs"><button aria-pressed={playerTab==='online'} onClick={()=>setPlayerTab('online')}>👥 Online</button><button aria-pressed={playerTab==='winner'} onClick={()=>setPlayerTab('winner')}>🏆 Winner</button></div><div className="dt-player-list">{(playerTab==='winner'?[...players].filter(player=>(profits[player.id]||0)>0).sort((a,b)=>(profits[b.id]||0)-(profits[a.id]||0)):players.slice(TABLE_AVATAR_COUNT)).map(player=><div className={'dt-player-row'+(arrivingPlayers.includes(player.id)?' dt-profile-enter':'')} data-player-id={player.id} data-side={demoPlayerSide(player.id-1,round)} key={player.id}><Art name={'avatar-'+player.avatar}/><span className="dt-player-name">Player {player.displayId}</span><div className="dt-player-amount">{!!profitBumps[player.id]&&<b className="dt-other-gain">+{profitBumps[player.id].toLocaleString('en-IN')}</b>}<b>{(profits[player.id]||0).toLocaleString('en-IN')}</b></div></div>)}{playerTab==='winner'&&!players.some(player=>(profits[player.id]||0)>0)&&<p>Winner amounts appear after a round.</p>}</div></section>:info==='history'?<Trend history={history} onClose={()=>setInfo(null)}/>:info&&<div className="dt-info" role="status"><button aria-label="Close information" onClick={()=>setInfo(null)}>×</button>Chips and displayed amounts are simulated values, not money.</div>}
 {reaction&&<div className="dt-local-reaction" role="status">{reaction}</div>}
 {panel&&<div className="dt-pop-shade" onClick={()=>setPanel(null)}><section className={'dt-pop dt-pop-'+panel} role="dialog" aria-modal="true" aria-label={panel} onClick={event=>event.stopPropagation()}>
 <header>{panel==='settings'?'SETTINGS':panel==='chips'?'Select chips':panel==='emote'?'EMOTE':panel==='player'?'PLAYER INFO':'JACKPOT · CARD EXAMPLES'}<button type="button" aria-label="Close panel" onClick={()=>setPanel(null)}>×</button></header>
 <div className="dt-pop-content">
 {panel==='settings'&&<div className="dt-settings-options"><label className="dt-settings-row"><span>Music</span><input type="checkbox" checked={musicEnabled} onChange={onToggleMusic}/></label><label className="dt-settings-row"><span>Sound effects</span><input type="checkbox" checked={soundEnabled} onChange={event=>setSoundEnabled(event.target.checked)}/></label><label className="dt-settings-row"><span>Dragon &amp; Tiger animation</span><input type="checkbox" checked={beastMotion} onChange={event=>setBeastMotion(event.target.checked)}/></label><div className="dt-settings-row"><span>Score</span><b>{score}</b></div><details className="dt-settings-rules"><summary>Game rules</summary><p>Two different cards are drawn uniformly from a fresh 52-card deck each round. Ace is low, King is high. Higher rank wins; equal ranks tie. Suits do not matter. Use virtual credits only. Each tap adds the selected chip to that side. Dragon and Tiger return twice the selected credits when correct; Tie returns nine times. Other selected credits are not returned.</p></details><small>Balance changes are session-only virtual credits, never money or withdrawable funds. The original Tiger Spin balance is not changed.</small></div>}
 {panel==='chips'&&<><p>Please select <strong>4</strong> chips ({draftMarkers.length}/4)</p><div className="dt-pop-chips">{markerOptions.map(value=><button key={value} type="button" aria-label={'Chip '+value} aria-pressed={draftMarkers.includes(value)} onClick={()=>setDraftMarkers(old=>old.includes(value)?old.filter(v=>v!==value):old.length<4?[...old,value]:old)}><MarkerIcon value={value}/></button>)}</div><button className="dt-pop-confirm" disabled={draftMarkers.length!==4} onClick={()=>{const values=[...draftMarkers].sort((a,b)=>a-b);setMarkerSet(values);if(!values.includes(marker))setMarker(values[0]);setPanel(null);}}>Confirm</button><small>Virtual chips only. No cash value.</small></>}
 {panel==='emote'&&<><div className="dt-pop-emotes">{(emoteTab==='emoji'?emotes:['Hello!','Nice round!','Good luck!','Well played!','Thanks!','Bye!']).map(value=><button key={value} className={emoteTab==='text'?'dt-pop-phrase':''} onClick={()=>showReaction(value)}>{value}</button>)}</div><div className="dt-pop-tabs"><button aria-pressed={emoteTab==='emoji'} onClick={()=>setEmoteTab('emoji')}>☺ Emoji</button><button aria-pressed={emoteTab==='text'} onClick={()=>setEmoteTab('text')}>T Text</button></div><small>Local reactions only.</small></>}
 {panel==='player'&&<><div className="dt-pop-profile"><Art name={'avatar-'+(players.find(p=>p.id===selectedPlayer)?.avatar??1)}/><div><b>Simulated Player {players.find(p=>p.id===selectedPlayer)?.displayId??selectedPlayer}</b><small>Simulated avatar</small></div><span>{(profits[selectedPlayer]||0).toLocaleString('en-IN')} pts</span></div><h3>Send Magic</h3><div className="dt-pop-magic">{magicItems.map(([icon,label])=><button key={label} aria-label={'Preview '+label} onClick={()=>showReaction(icon+' · Player '+(players.find(p=>p.id===selectedPlayer)?.displayId??selectedPlayer))}><span>{icon}</span><small>Free</small></button>)}</div><small>Local visual effects; no real recipients.</small></>}
 {panel==='jackpot'&&<><div className="dt-pop-jack-head"><div><b>JACKPOT</b><strong>Illustration</strong></div><div><b>ROUND</b><strong>{round}</strong></div></div><div className="dt-pop-card-area"><b>{phase==='choose'?'Next round · '+seconds+'s':phase==='result'?'Round result':'Showdown…'}</b><div>{(phase==='choose'||phase==='deal'?['◆','◆','◆']:['A♠','K♠','Q♠']).map((card,i)=><span key={i} data-back={card==='◆'}>{card}</span>)}</div></div><h3>Three-card hand examples</h3><div className="dt-pop-hands">{[['SET','7♠ 7♥ 7♦'],['PURE SEQ','Q♠ K♠ A♠'],['SEQ','4♣ 5♥ 6♠'],['COLOR','2♦ 6♦ J♦'],['PAIR','3♣ 3♥ K♦'],['HIGH CARD','2♣ 7♥ Q♦']].map(([name,example])=><div key={name}><b>{name}</b><span>{example}</span></div>)}</div><small>Illustrative cards only. No jackpot payout, betting or additional game outcome.</small></>}
 </div></section></div>}

 </div></main>;
}

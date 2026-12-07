import {useEffect,useRef} from 'react';

export function useTableAudio(lowerMusic:(lower:boolean)=>void){
 const audioRef=useRef<AudioContext|null>(null);
 const otherEffects=useRef<GainNode|null>(null);
 const restoreMusicTimer=useRef(0);
 const buffers=useRef(new Map<string,AudioBuffer>());
 useEffect(()=>{
   if(!window.AudioContext)return;
   const ctx=new AudioContext();
   audioRef.current=ctx;
   const bed=ctx.createGain();
   bed.connect(ctx.destination);
   otherEffects.current=bed;
   const abort=new AbortController();
   const unlock=()=>{if(ctx.state==='suspended')void ctx.resume().catch(()=>{});};
   window.addEventListener('pointerdown',unlock);
   window.addEventListener('keydown',unlock);
   for(const name of ['coin-bag','card-flip','single-coin','tick','timer-end','dragon-roar','tiger-roar']){
     void fetch('/assets/dragon-tiger/audio/'+name+'.mp3',{signal:abort.signal})
       .then(response=>{if(!response.ok)throw Error('Missing game audio');return response.arrayBuffer();})
       .then(bytes=>ctx.decodeAudioData(bytes))
       .then(buffer=>{if(!abort.signal.aborted)buffers.current.set(name,buffer);})
       .catch(()=>{});
   }
   return ()=>{
     abort.abort();window.removeEventListener('pointerdown',unlock);window.removeEventListener('keydown',unlock);
     window.clearTimeout(restoreMusicTimer.current);lowerMusic(false);otherEffects.current=null;
     buffers.current.clear();audioRef.current=null;void ctx.close().catch(()=>{});
   };
 },[lowerMusic]);
 const chipVoice=useRef<AudioBufferSourceNode|null>(null);
 const nextTableClink=useRef(0);
 const playEffect=(name:string,volume=1.4)=>{
   const ctx=audioRef.current,buffer=buffers.current.get(name);
   if(!ctx||ctx.state!=='running'||!buffer)return;
   const source=ctx.createBufferSource(),gain=ctx.createGain();
   source.buffer=buffer;gain.gain.value=volume;
   const priority=name==='tick'||name==='timer-end'||name==='single-coin';
   const bed=otherEffects.current;
   if(priority&&bed){
     const now=ctx.currentTime;
     const hold=name==='tick'?1.04:buffer.duration+0.12;
     bed.gain.cancelScheduledValues(now);
     bed.gain.setValueAtTime(0.22,now);
     bed.gain.setTargetAtTime(1,now+hold,0.075);
     lowerMusic(true);
     window.clearTimeout(restoreMusicTimer.current);
     restoreMusicTimer.current=window.setTimeout(()=>lowerMusic(false),hold*1000);
     let peak=0;
     for(let channel=0;channel<buffer.numberOfChannels;channel++){
       const samples=buffer.getChannelData(channel);
       for(const sample of samples)peak=Math.max(peak,Math.abs(sample));
     }
     if(peak>0)gain.gain.value=Math.min(8,0.93/peak);
   }
   source.connect(gain);gain.connect(priority?ctx.destination:(bed??ctx.destination));
   source.onended=()=>{source.disconnect();gain.disconnect();};
   source.start();
   return source;
 };
 const playChipThrow=(table=false)=>{
   const now=performance.now();
   if(table&&now<nextTableClink.current)return;
   const voice=playEffect('coin-bag',table?0.24:1.4);
   if(!voice)return;
   chipVoice.current?.stop();
   chipVoice.current=voice;
   nextTableClink.current=now+voice.buffer!.duration*1000+200+Math.random()*250;
 };
 return {playEffect,playChipThrow};
}

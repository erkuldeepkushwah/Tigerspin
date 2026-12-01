import { useEffect, useRef, useState } from 'react';
import { BookOpen, Check, Copy, Gift, Link, LockKeyhole, Play, Share2, Youtube } from 'lucide-react';
import { RewardPage } from './RewardPage';
import './promotionRewards.css';

interface RewardHeroProps {
  lead: string;
  emphasis: string;
}

function RewardHero({ lead, emphasis }: RewardHeroProps) {
  return (
    <div className="db-hero promo-hero">
      <span className="promo-art promo-hero-art" aria-hidden="true" />
      <div className="db-hero-copy">
        <strong aria-hidden="true">{lead} <em>{emphasis}</em></strong>
      </div>
    </div>
  );
}

interface InviteFriendsProps {
  points: number;
  link: string;
  message: string;
  onBack: () => void;
  onCopy: (copiedMessage?: string) => void;
  onShare: () => void;
}

export function InviteFriends({ points, link, message, onBack, onCopy, onShare }: InviteFriendsProps) {
  const shareTitle = 'Tiger Spin arcade';
  const encodedLink = encodeURIComponent(link);
  const socials = [
    { name: 'WhatsApp', icon: 'whatsapp', href: `https://wa.me/?text=${encodeURIComponent(`${shareTitle} ${link}`)}` },
    { name: 'Telegram', icon: 'telegram', href: `https://t.me/share/url?url=${encodedLink}&text=${encodeURIComponent(shareTitle)}` },
    { name: 'Facebook', icon: 'facebook', href: `https://www.facebook.com/sharer/sharer.php?u=${encodedLink}` },
  ];

  return (
    <RewardPage title="Invite Friends" onBack={onBack}>
      <div className="promo-invite">
        <RewardHero lead="Invite" emphasis="Friends" />

        <section className="promo-panel promo-feature">
          <span className="promo-art promo-people" aria-hidden="true" />
          <div className="promo-feature-copy">
            <h2>My Invitation</h2>
            <p>No tracked registrations or referral payments.</p>
          </div>
        </section>

        <section className="promo-panel promo-feature">
          <span className="promo-art promo-coins" aria-hidden="true" />
          <div className="promo-feature-copy">
            <h2>My Rewards</h2>
            <div className="promo-points"><strong>₹{points.toLocaleString('en-IN')}</strong><span>virtual points</span></div>
            <p>Earned from optional check-in and tutorial. No cash value.</p>
          </div>
        </section>

        <section className="promo-panel promo-share">
          <h2><Share2 aria-hidden="true" /> Share to your social media</h2>
          <div className="promo-socials" aria-label="Sharing options" role="group">
            {socials.map(({ name, icon, href }) => (
              <a href={href} target="_blank" rel="noopener noreferrer" key={name}>
                <span className={`promo-art promo-social-icon promo-social-${icon}`} aria-hidden="true" />
                {name}
              </a>
            ))}
            <button type="button" aria-label="Copy link for Instagram" onClick={() => onCopy('Link copied. Paste it into Instagram.')}>
              <span className="promo-art promo-social-icon promo-social-instagram" aria-hidden="true" />
              Instagram
            </button>
            <button type="button" aria-label="More sharing options" onClick={onShare}>
              <span className="promo-art promo-social-icon promo-social-more" aria-hidden="true" />
              More
            </button>
          </div>
          <button type="button" className="promo-action" onClick={onShare}><Share2 aria-hidden="true" /> Share Link</button>
          <div className="promo-copy">
            <label className="promo-link">
              <Link aria-hidden="true" />
              <input aria-label="Share link" value={link} readOnly onFocus={event => event.currentTarget.select()} />
            </label>
            <button type="button" className="promo-action" onClick={() => onCopy()}><Copy aria-hidden="true" /> Copy</button>
          </div>
          <p className={message ? 'promo-message' : 'sr-only'} role="status">{message}</p>
        </section>
      </div>
    </RewardPage>
  );
}

interface NoviceTaskProps {
  reward: number;
  guideRead: boolean;
  practiceComplete: boolean;
  watchComplete: boolean;\n  onWatchComplete: () => void;
  claimed: boolean;
  onBack: () => void;
  onRead: () => void;
  onPlay: () => void;
  onClaim: () => void;
}

interface YouTubeApiWindow extends Window {YT?:{Player:new(element:HTMLElement,options:unknown)=>{destroy:()=>void;getCurrentTime:()=>number}};onYouTubeIframeAPIReady?:()=>void}
function TutorialVideo({completed,onComplete}:{completed:boolean;onComplete:()=>void}){
 const host=useRef<HTMLDivElement>(null);const [seconds,setSeconds]=useState(0);
 useEffect(()=>{let active=true,timer=0,elapsed=0,lastTime=0;let player:{destroy:()=>void;getCurrentTime:()=>number}|undefined;const view=window as YouTubeApiWindow;
 const create=()=>{if(!active||!host.current||!view.YT?.Player)return;player=new view.YT.Player(host.current,{videoId:'dLT8z1LmYbM',playerVars:{origin:window.location.origin,rel:0},events:{onStateChange:(event:{data:number})=>{if(timer)window.clearInterval(timer);timer=0;if(event.data!==1||completed)return;lastTime=player?.getCurrentTime()??0;timer=window.setInterval(()=>{const current=player?.getCurrentTime()??lastTime;const delta=current-lastTime;if(delta>0&&delta<1.5)elapsed+=delta;lastTime=current;setSeconds(Math.min(20,Math.floor(elapsed)));if(elapsed>=20){window.clearInterval(timer);timer=0;onComplete()}},250)}}})};
 if(view.YT?.Player)create();else{const prior=view.onYouTubeIframeAPIReady;view.onYouTubeIframeAPIReady=()=>{prior?.();create()};if(!document.querySelector('script[data-youtube-iframe-api]')){const script=document.createElement('script');script.src='https://www.youtube.com/iframe_api';script.dataset.youtubeIframeApi='true';document.head.append(script)}}
 return()=>{active=false;if(timer)window.clearInterval(timer);player?.destroy()};
 },[completed,onComplete]);
 return <><div className="promo-video-frame"><div ref={host}/></div><p>{completed?'Video watched':`Watch for 20 seconds · ${seconds}/20`}</p><progress className="promo-progress" aria-label="Video watch progress" value={completed?20:seconds} max={20}/></>;
}

export function NoviceTask({ reward, guideRead, practiceComplete, watchComplete, onWatchComplete, claimed, onBack, onRead, onPlay, onClaim }: NoviceTaskProps) {
  return (
    <RewardPage title="Novice Task" onBack={onBack}>
      <div className="promo-novice">
        <RewardHero lead="Novice" emphasis="Task" />

        <section className="promo-panel promo-feature">
          <div className="promo-feature-copy promo-video-task">
            <h2><Youtube aria-hidden="true" /> Watch the video</h2>
            <TutorialVideo completed={watchComplete} onComplete={onWatchComplete} />
          </div>
        </section>

        <section className="promo-panel promo-feature">
          <div className="promo-feature-copy promo-video-task">
            <h2><Youtube aria-hidden="true" /> Watch the video</h2>
            <TutorialVideo completed={watchComplete} onComplete={onWatchComplete} />
          </div>
        </section>

        <section className="promo-panel promo-feature">
          <span className="promo-art promo-book" aria-hidden="true" />
          <div className="promo-feature-copy">
            <h2>Tiger Spin tutorial</h2>
            <p>Tap Spin to play one round.</p>
            <button type="button" className="promo-action" disabled={guideRead} onClick={onRead}>
              {guideRead ? <Check aria-hidden="true" /> : <BookOpen aria-hidden="true" />}
              {guideRead ? 'Completed' : 'Mark guide read'}
            </button>
          </div>
        </section>

        <section className="promo-panel promo-feature">
          <span className="promo-art promo-controller" aria-hidden="true" />
          <div className="promo-feature-copy">
            <h2>Try one practice round</h2>
            <progress className="promo-progress" aria-label="Practice rounds completed" value={Number(practiceComplete)} max={1} />
            <p>{Number(practiceComplete)}/1 complete</p>
            <button type="button" className="promo-action promo-play" onClick={onPlay}><Play aria-hidden="true" /> GO</button>
          </div>
        </section>

        <button type="button" className="promo-panel promo-claim" disabled={claimed || !guideRead || !practiceComplete || !watchComplete} onClick={onClaim}>
          <span className="promo-art promo-gift" aria-hidden="true" />
          <span className="promo-claim-label">
            {claimed && <Check aria-hidden="true" />}
            {!claimed && (!guideRead || !practiceComplete || !watchComplete) && <LockKeyhole aria-hidden="true" />}
            {claimed ? 'Received' : 'Receive'} <strong>₹{reward}</strong>
          </span>
        </button>
        <p className="sr-only" role="status">{claimed ? `${reward} virtual points received.` : ''}</p>
      </div>
    </RewardPage>
  );
}

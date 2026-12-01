import { useEffect, useRef, useState } from 'react';
import { Copy, Link, Share2, Youtube } from 'lucide-react';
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
  const shareTitle = 'Download Tiger Spin for Android';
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

const noviceVideos = [
  { id: 'dLT8z1LmYbM', label: 'Original video' },
  { id: 'jI7W5fnrqMs', label: 'Video 1' },
  { id: 'Kcj9BiMw6eU', label: 'Video 2' },
  { id: 'lmIrGpDE5qI', label: 'Video 3' },
  { id: 'QfL6-hRre2c', label: 'Video 4' },
  { id: 'fjcQtAYWVoE', label: 'Video 5' },
  { id: '35NH6I8MS2o', label: 'Video 6' },
];

type VideoPlayer = {
  getCurrentTime: () => number;
  destroy: () => void;
};
type YouTubeApi = {
  Player: new (element: HTMLElement, options: {
    videoId: string;
    width: string;
    height: string;
    playerVars: Record<string, string | number>;
    events: { onStateChange: (event: { data: number }) => void };
  }) => VideoPlayer;
  PlayerState: { PLAYING: number };
};

let apiPromise: Promise<YouTubeApi> | null = null;
function youtubeApi(): Promise<YouTubeApi> {
  if (apiPromise) return apiPromise;
  apiPromise = new Promise((resolve, reject) => {
    const global = window as typeof window & { YT?: YouTubeApi; onYouTubeIframeAPIReady?: () => void };
    if (global.YT?.Player) { resolve(global.YT); return; }
    const previous = global.onYouTubeIframeAPIReady;
    global.onYouTubeIframeAPIReady = () => { previous?.(); resolve(global.YT!); };
    const script = document.createElement('script');
    script.src = 'https://www.youtube.com/iframe_api';
    script.onerror = () => { apiPromise = null; reject(new Error('Video player unavailable')); };
    document.head.append(script);
  });
  return apiPromise;
}

function NoviceVideo({ id, label, active, earned, onPlay, onReward }: {
  id: string; label: string; active: boolean; earned: boolean; onPlay: () => void; onReward: (id: string) => void;
}) {
  const playerHost = useRef<HTMLDivElement>(null);
  const [seconds, setSeconds] = useState(0);
  const [error, setError] = useState(false);
  const earnedRef = useRef(earned);
  const rewardRef = useRef(onReward);
  earnedRef.current = earned;
  rewardRef.current = onReward;

  useEffect(() => {
    if (!active || !playerHost.current) return;
    let cancelled = false;
    let playing = false;
    let player: VideoPlayer | undefined;
    let lastPosition = 0;
    let watched = 0;
    const interval = window.setInterval(() => {
      if (!playing || document.hidden || earnedRef.current || !player) return;
      const position = player.getCurrentTime();
      const elapsed = position - lastPosition;
      lastPosition = position;
      if (elapsed <= 0 || elapsed > 1.5) return;
      watched += elapsed;
      setSeconds(Math.min(25, Math.floor(watched)));
      if (watched >= 25) {
        playing = false;
        earnedRef.current = true;
        rewardRef.current(id);
      }
    }, 500);
    void youtubeApi().then(api => {
      if (cancelled || !playerHost.current) return;
      player = new api.Player(playerHost.current, {
        videoId: id,
        width: '100%',
        height: '100%',
        playerVars: { autoplay: 1, playsinline: 1, origin: window.location.origin },
        events: {
          onStateChange: event => {
            playing = event.data === api.PlayerState.PLAYING;
            lastPosition = player?.getCurrentTime() ?? 0;
          },
        },
      });
    }).catch(() => { if (!cancelled) setError(true); });
    return () => {
      cancelled = true;
      window.clearInterval(interval);
      player?.destroy();
    };
  }, [active, id]);

  return <div className="promo-video-item">
  {active ? <div className="promo-video-frame"><div ref={playerHost} aria-label={`YouTube · ${label}`} /></div> : (
    <button
      type="button"
      className="promo-video-cover"
      aria-label={`Play ${label} on YouTube`}
      onClick={onPlay}
    >
      <img src={`/promotion/videos/${id}.webp`} alt="" width={768} height={432} loading="lazy" decoding="async" />
    </button>
  )}
  <p className="promo-video-reward" role="status">
    {earned ? '₹50 virtual points added' : error ? 'Video unavailable. Try again.' : active ? `Watch 25 sec · ${seconds}/25 sec · Earn ₹50 virtual points` : 'Watch 25 sec · Earn ₹50 virtual points'}
  </p>
  </div>;
}

export function NoviceTask({ onBack, points, watchedVideos, onReward }: {
  onBack: () => void; points: number; watchedVideos: string[]; onReward: (id: string) => void;
}) {
  const [activeVideoId, setActiveVideoId] = useState<string | null>(null);

  return (
    <RewardPage title="Novice Task" onBack={onBack}>
      <section className="promo-video-list" aria-labelledby="novice-video-heading">
        <h2 id="novice-video-heading"><Youtube aria-hidden="true" /> YouTube videos</h2>
        <p className="promo-video-balance">Rewards ₹{points.toLocaleString('en-IN')} · virtual points</p>
        {noviceVideos.map(({ id, label }) => (
          <NoviceVideo key={id} id={id} label={label} active={activeVideoId === id} earned={watchedVideos.includes(id)} onPlay={() => setActiveVideoId(id)} onReward={onReward} />
        ))}
      </section>
    </RewardPage>
  );
}

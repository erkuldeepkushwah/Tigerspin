import { useState } from 'react';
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

const noviceVideos = [
  { id: 'dLT8z1LmYbM', label: 'Original video' },
  { id: 'jI7W5fnrqMs', label: 'Video 1' },
  { id: 'Kcj9BiMw6eU', label: 'Video 2' },
  { id: 'lmIrGpDE5qI', label: 'Video 3' },
  { id: 'QfL6-hRre2c', label: 'Video 4' },
  { id: 'fjcQtAYWVoE', label: 'Video 5' },
  { id: '35NH6I8MS2o', label: 'Video 6' },
];

function NoviceVideo({ id, label, active, onPlay }: { id: string; label: string; active: boolean; onPlay: () => void }) {
  if (active) {
    return (
      <iframe
        className="promo-video-frame"
        title={`YouTube · ${label}`}
        src={`https://www.youtube.com/embed/${id}?autoplay=1&playsinline=1`}
        width={560}
        height={315}
        allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
        referrerPolicy="strict-origin-when-cross-origin"
        allowFullScreen
      />
    );
  }

  return (
    <button
      type="button"
      className="promo-video-cover"
      aria-label={`Play ${label} on YouTube`}
      onClick={onPlay}
    >
      <img src={`/promotion/videos/${id}.webp`} alt="" width={768} height={432} loading="lazy" decoding="async" />
    </button>
  );
}

export function NoviceTask({ onBack }: { onBack: () => void }) {
  const [activeVideoId, setActiveVideoId] = useState<string | null>(null);

  return (
    <RewardPage title="Novice Task" onBack={onBack}>
      <section className="promo-video-list" aria-labelledby="novice-video-heading">
        <h2 id="novice-video-heading"><Youtube aria-hidden="true" /> YouTube videos</h2>
        {noviceVideos.map(({ id, label }) => (
          <NoviceVideo key={id} id={id} label={label} active={activeVideoId === id} onPlay={() => setActiveVideoId(id)} />
        ))}
      </section>
    </RewardPage>
  );
}

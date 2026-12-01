import { useEffect, useState } from 'react';
import { characterPose, characterPreview, type CharacterMood } from '../game/characters';

interface CabinetCharacterProps {
  gameSlug: string;
  mood: CharacterMood;
  fullEffects: boolean;
  hasSpun: boolean;
}

export function CabinetCharacter({ gameSlug, mood, fullEffects, hasSpun }: CabinetCharacterProps) {
  const [failedAnimation, setFailedAnimation] = useState<string>();
  const [idleReady, setIdleReady] = useState(false);
  const pose = characterPose(gameSlug, mood);
  const idle = mood === 'idle';
  const preview = characterPreview(gameSlug);

  useEffect(() => {
    if (!hasSpun) return;
    const animate = fullEffects || !window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    for (const result of ['lose', 'win'] as const) {
      const reaction = characterPose(gameSlug, result);
      const image = new Image();
      image.fetchPriority = 'low';
      image.src = animate ? reaction.animated : reaction.still;
    }
  }, [gameSlug, fullEffects, hasSpun]);

  return (
    <picture
      className="tiger-top-character absolute"
      style={idle && !idleReady ? { backgroundImage: `url(${preview})` } : undefined}
    >
      {failedAnimation !== pose.animated && (
        <source
          type="image/webp"
          media={fullEffects ? undefined : '(prefers-reduced-motion: no-preference)'}
          srcSet={pose.animated}
        />
      )}
      <img
        src={idle ? preview : pose.still}
        alt=""
        width={256}
        height={256}
        draggable={false}
        fetchPriority={idle ? 'high' : undefined}
        onLoad={() => { if (idle) setIdleReady(true); }}
        onError={() => setFailedAnimation(pose.animated)}
      />
    </picture>
  );
}

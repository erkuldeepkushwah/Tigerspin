import { useEffect, useState } from 'react';
import { characterPose, type CharacterMood } from '../game/characters';

interface CabinetCharacterProps {
  gameSlug: string;
  mood: CharacterMood;
  fullEffects: boolean;
}

export function CabinetCharacter({ gameSlug, mood, fullEffects }: CabinetCharacterProps) {
  const [failedAnimation, setFailedAnimation] = useState<string>();
  const pose = characterPose(gameSlug, mood);

  useEffect(() => {
    const animate = fullEffects || !window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    for (const result of ['lose', 'win'] as const) {
      const reaction = characterPose(gameSlug, result);
      const image = new Image();
      image.fetchPriority = 'low';
      image.src = animate ? reaction.animated : reaction.still;
    }
  }, [gameSlug, fullEffects]);

  return (
    <picture className="tiger-top-character absolute">
      {failedAnimation !== pose.animated && (
        <source
          type="image/webp"
          media={fullEffects ? undefined : '(prefers-reduced-motion: no-preference)'}
          srcSet={pose.animated}
        />
      )}
      <img
        src={pose.still}
        alt=""
        width={256}
        height={256}
        draggable={false}
        onError={() => setFailedAnimation(pose.animated)}
      />
    </picture>
  );
}

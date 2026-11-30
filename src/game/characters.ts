const assetDirectory = '/assets/icons/dashbord';

export type CharacterMood = 'idle' | 'lose' | 'win';

export const WIN_CHEER_SOUND = `${assetDirectory}/sounds/hooray.mp3`;

export function characterPose(gameSlug: string, mood: CharacterMood) {
  const character = gameSlug === 'lucky-piggy' ? 'fortune-pig' : gameSlug;
  const pose = `${assetDirectory}/characters/${character}/${mood}`;
  return { animated: `${pose}.webp`, still: `${pose}.png` };
}

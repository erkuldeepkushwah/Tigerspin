const assetDirectory = '/assets/icons/dashbord';

export type CharacterMood = 'idle' | 'lose' | 'win';

export const WIN_CHEER_SOUND = `${assetDirectory}/sounds/hooray.mp3`;

export function characterPreview(gameSlug: string) {
  return `/arcade-art/characters/${gameSlug}.png`;
}

export function characterPose(gameSlug: string, mood: CharacterMood) {
  const pose = `${assetDirectory}/characters/${gameSlug}/${mood}`;
  return { animated: `${pose}.webp`, still: `${pose}.png` };
}

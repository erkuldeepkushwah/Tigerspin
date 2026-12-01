const assetDirectory = '/assets/icons/dashbord';

export type CharacterMood = 'idle' | 'lose' | 'win';

export const WIN_CHEER_SOUND = `${assetDirectory}/sounds/hooray.mp3`;

export function characterPose(gameSlug: string, mood: CharacterMood) {
  // New lobby characters have static artwork until individual mood animations exist.
  if (['shanp', 'sheru', 'kala-billa'].includes(gameSlug)) {
    const art = `/arcade-art/${gameSlug}.webp`;
    return { animated: art, still: art };
  }
  const pose = `${assetDirectory}/characters/${gameSlug}/${mood}`;
  return { animated: `${pose}.webp`, still: `${pose}.png` };
}

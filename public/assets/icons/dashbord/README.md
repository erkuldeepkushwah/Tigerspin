# Tiger Spin character emotions

Each of the 12 character folders contains three animated, transparent 256 × 256 WebPs and three matching still PNGs.

| Game state | File | Reaction |
| --- | --- | --- |
| Idle or spinning | `idle.webp` | Relaxed smile, breathing and eye blink |
| Losing round | `lose.webp` | Downturned mouth, lowered pose and eye blink |
| Winning round | `win.webp` | Open-mouth cheer, double bounce, side tilt and eye blink |

Open `Preview.html` after extracting the ZIP to try all three states. Win plays the included `sounds/hooray.mp3` once in the preview. The WebPs are silent so you can control when the sound plays in your game.

## Use in the game

Copy `characters` and `sounds` into `public/assets/emotions`. Use the character slug from the folder name and change the image when the game result changes.

```js
const base = '/assets/emotions';
const hooray = new Audio(base + '/sounds/hooray.mp3');

function showReaction(avatar, character, mood) {
  avatar.src = base + '/characters/' + character + '/' + mood + '.webp';
  if (mood === 'win') {
    hooray.currentTime = 0;
    hooray.play().catch(() => {});
  }
}

// At the start of a spin
showReaction(avatar, 'fortune-ox', 'idle');

// After settling the result
showReaction(avatar, 'fortune-ox', didWin ? 'win' : 'lose');
```

Use `.png` with the same state name for a still image. The poses share a common canvas and foot anchor.

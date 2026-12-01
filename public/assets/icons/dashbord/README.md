# Tiger Spin character emotions

Each playable character, including Shanp, Sheru and Kala Billa, has three animated, transparent 256 × 256 WebPs and three matching still PNGs.

| Game state | File | Reaction |
| --- | --- | --- |
| Idle or spinning | `idle.webp` | Relaxed smile, breathing and eye blink |
| Losing round | `lose.webp` | Downturned mouth, lowered pose and eye blink |
| Winning round | `win.webp` | Open-mouth cheer, double bounce, side tilt and eye blink |

Open `Preview.html` to try the three states. Selecting Win plays `sounds/hooray.mp3` once. The WebPs are silent.

## Use in the game

Use the slug from `characters/` and set the pose when the spin starts or settles. The cabinet and win celebration use the selected game's character assets from `public/assets/icons/dashbord`.

```js
const base = '/assets/icons/dashbord';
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

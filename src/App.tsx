import { useCallback, useEffect, useRef, useState } from 'react';
import { CabinetCharacter } from './components/CabinetCharacter';
import { GameModal, type ModalType } from './components/GameModal';
import { PaylineOverlay } from './components/PaylineOverlay';
import { ReelColumn } from './components/ReelColumn';
import { WinCelebration } from './components/WinCelebration';
import { soundEngine, triggerHaptic } from './game/audio';
import {
  ASSETS,
  BETS,
  BOARD_HEIGHT,
  BOARD_WIDTH,
  DEFAULT_BALANCE,
  DEFAULT_BANNER_TEXT,
  HOTSPOTS,
  INITIAL_GRID,
  MOBILE_LAYOUT_MEDIA,
  REEL_GAP,
  REEL_HEIGHT,
  REEL_LEFT,
  REEL_TOP,
  REELS_TOTAL_WIDTH,
  SYMBOLS,
  formatINR,
  type Grid,
} from './game/constants';
import {
  evaluateGrid,
  generatePracticeGrid,
  generateLimitedPracticeGrid,
  PRACTICE_BALANCE_CAP,
  usesLimitedWins,
  loadPersistedState,
  savePersistedState,
  type SpinEvaluation,
} from './game/engine';
import './cascade.css';

function useAnimatedValue(target: number, durationMs = 420, fullEffects = true): number {
  const [displayed, setDisplayed] = useState(target);
  const currentRef = useRef(target);

  useEffect(() => {
    const startVal = currentRef.current;
    if (Math.abs(target - startVal) < 0.005) {
      currentRef.current = target;
      setDisplayed(target);
      return;
    }

    const reducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    if ((!fullEffects && reducedMotion) || durationMs <= 0) {
      currentRef.current = target;
      setDisplayed(target);
      return;
    }

    const startTime = performance.now();
    let rafId = 0;

    const tick = (now: number) => {
      const p = Math.min(1, (now - startTime) / durationMs);
      const eased = 1 - Math.pow(1 - p, 3);
      const val = startVal + (target - startVal) * eased;
      currentRef.current = val;
      setDisplayed(val);
      if (p < 1) {
        rafId = requestAnimationFrame(tick);
      } else {
        currentRef.current = target;
        setDisplayed(target);
      }
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [target, durationMs, fullEffects]);

  return displayed;
}

interface AppProps {
  gameSlug?: string;
  onLobby?: () => void;
  musicEnabled?: boolean;
  onToggleMusic?: () => void;
  onPracticeComplete?: () => void;
}

export default function App({ gameSlug = 'fortune-tiger', onLobby, onPracticeComplete, musicEnabled, onToggleMusic }: AppProps = {}) {
  const [persisted] = useState(() => loadPersistedState());

  const [balance, setBalance] = useState(persisted.balance);
  const [betIndex, setBetIndex] = useState(persisted.betIndex);
  const [soundEnabled, setSoundEnabled] = useState(persisted.soundEnabled);
  const [turbo, setTurbo] = useState(persisted.turbo);
  const [hapticsEnabled, setHapticsEnabled] = useState(persisted.hapticsEnabled);

  const [grid, setGrid] = useState<Grid>(INITIAL_GRID);
  const [spinId, setSpinId] = useState(0);
  const [slamSignal, setSlamSignal] = useState(0);
  const [spinning, setSpinning] = useState(false);
  const [autoSpin, setAutoSpin] = useState(false);
  const [fullEffects, setFullEffects] = useState(() => { try { return localStorage.getItem('tiger-full-effects') !== 'off'; } catch { return true; } });
  useEffect(() => { try { localStorage.setItem('tiger-full-effects', fullEffects ? 'on' : 'off'); } catch {} }, [fullEffects]);
  const [bonus, setBonus] = useState(persisted.bonus);
  const bonusRef = useRef(persisted.bonus);
  const freeSpinRef = useRef(false);
  const practiceLossStreakRef = useRef(persisted.lossStreak);
  const limitedWinsRef = useRef(persisted.limitedWins);
  const celebrationOpenRef = useRef(false);
  const celebrationTimerRef = useRef<number | null>(null);
  const [winCrush, setWinCrush] = useState(false);

  const [lastWin, setLastWin] = useState(persisted.lastWin);
  // Mobile displays the last successful win, not a credit for the current spin.
  const [lastSuccessfulWin, setLastSuccessfulWin] = useState(persisted.lastSuccessfulWin);
  const [evaluation, setEvaluation] = useState<SpinEvaluation | null>(null);
  const [showWinVisuals, setShowWinVisuals] = useState(false);
  const [celebration, setCelebration] = useState<{
    tier: 'big' | 'mega' | 'super';
    amount: number;
  } | null>(null);

  const [bannerText, setBannerText] = useState(DEFAULT_BANNER_TEXT);
  const [bannerIsWin, setBannerIsWin] = useState(false);
  const [bannerKey, setBannerKey] = useState(0);

  const [modal, setModal] = useState<ModalType>(null);
  const [pressedButton, setPressedButton] = useState<string | null>(null);
  const [pullOffset, setPullOffset] = useState(0);
  const [scale, setScale] = useState(1);
  const [winViewportScale, setWinViewportScale] = useState(1);
  const [mobileLayout, setMobileLayout] = useState(() => window.matchMedia(MOBILE_LAYOUT_MEDIA).matches);

  const bet = BETS[betIndex];
  const animatedBalance = useAnimatedValue(balance, 440, fullEffects);
  const animatedWin = useAnimatedValue(lastWin, 520, fullEffects);

  // Refs for clean async callbacks without stale closures
  const spinningRef = useRef(false);
  const balanceRef = useRef(balance);
  const betRef = useRef(bet);
  const autoSpinRef = useRef(autoSpin);
  const turboRef = useRef(turbo);
  const hapticsRef = useRef(hapticsEnabled);
  const modalRef = useRef<ModalType>(modal);
  const pendingEvalRef = useRef<SpinEvaluation | null>(null);
  const settledColsRef = useRef<Set<number>>(new Set());
  const autoTimerRef = useRef<number | null>(null);
  const swipeRef = useRef<{
    pointerId: number;
    startY: number;
    maxDeltaY: number;
    moved: boolean;
  } | null>(null);

  balanceRef.current = balance;
  betRef.current = bet;
  autoSpinRef.current = autoSpin;
  turboRef.current = turbo;
  hapticsRef.current = hapticsEnabled;
  modalRef.current = modal;

  // Keep audio engine synced with setting
  useEffect(() => {
    soundEngine.setEnabled(soundEnabled);
  }, [soundEnabled]);

  // Persist user preferences and Practice balance
  useEffect(() => {
    savePersistedState({
      bonus, lastWin, lastSuccessfulWin,
      limitedWins: limitedWinsRef.current,
      lossStreak: practiceLossStreakRef.current,
      balance,
      betIndex,
      soundEnabled,
      turbo,
      hapticsEnabled,
    });
  }, [balance, betIndex, soundEnabled, turbo, hapticsEnabled, bonus, lastWin, lastSuccessfulWin, evaluation]);

  // Warm up upcoming symbols and celebrations behind the visible cabinet artwork.
  useEffect(() => {
    const urls = [
      ...SYMBOLS.map((symbol) => symbol.image),
      '/assets/icons/super-mega-win-assets/gold-coin.svg',
    ];
    urls.forEach((url) => {
      const img = new Image();
      img.fetchPriority = 'low';
      img.src = url;
    });
  }, []);

  // Prepare the small mobile celebration background once play begins.
  const hasSpun = spinId > 0;
  useEffect(() => {
    if (!mobileLayout || !hasSpun) return;
    const background = new Image();
    background.fetchPriority = 'low';
    background.src = '/assets/tiger/win-bg-mobile.svg';
  }, [mobileLayout, hasSpun]);

  // Responsive viewport scaling tuned for mobile browsers (visualViewport-aware)
  useEffect(() => {
    const computeScale = () => {
      const vv = window.visualViewport;
      const vw = vv ? vv.width : window.innerWidth;
      const vh = vv ? vv.height : window.innerHeight;
      setMobileLayout(window.matchMedia(MOBILE_LAYOUT_MEDIA).matches);
      const isMobilePortrait = vw < 768 && vh > vw;
      const nextScale = isMobilePortrait
        ? vw / BOARD_WIDTH
        : Math.min(vw / BOARD_WIDTH, vh / BOARD_HEIGHT);
      setScale(nextScale);
      setWinViewportScale(Math.min(vw / BOARD_WIDTH, vh / BOARD_HEIGHT));
    };

    computeScale();
    window.addEventListener('resize', computeScale);
    window.addEventListener('orientationchange', computeScale);
    window.visualViewport?.addEventListener('resize', computeScale);

    return () => {
      window.removeEventListener('resize', computeScale);
      window.removeEventListener('orientationchange', computeScale);
      window.visualViewport?.removeEventListener('resize', computeScale);
    };
  }, []);

  const clearAutoTimer = useCallback(() => {
    if (autoTimerRef.current !== null) {
      window.clearTimeout(autoTimerRef.current);
      autoTimerRef.current = null;
    }
  }, []);

  const updateBanner = useCallback((text: string, isWin = false) => {
    setBannerText(text);
    setBannerIsWin(isWin);
    setBannerKey((k) => k + 1);
  }, []);

  const triggerSpin = useCallback(() => {
    soundEngine.unlock();
    clearAutoTimer();

    if (modalRef.current !== null || celebrationOpenRef.current) return;

    // If currently spinning, tapping spin acts as instant quick-slam!
    if (spinningRef.current) {
      setSlamSignal((s) => s + 1);
      triggerHaptic(10, hapticsRef.current);
      return;
    }

    const currentBet = betRef.current;
    const free = bonusRef.current.remaining > 0;
    if (!free && balanceRef.current < currentBet) {
      setAutoSpin(false);
      setModal('lowBalance');
      updateBanner('Lower your bet or reset the practice game');
      triggerHaptic([18, 40, 18], hapticsRef.current);
      return;
    }

    freeSpinRef.current = free;
    const nextBalance = free ? balanceRef.current : Math.round((balanceRef.current - currentBet) * 100) / 100;
    const lossStreak = practiceLossStreakRef.current;
    const nextGrid = limitedWinsRef.current
      ? generateLimitedPracticeGrid(lossStreak >= 3 && Math.round((nextBalance + currentBet * 2) * 100) / 100 <= PRACTICE_BALANCE_CAP)
      : generatePracticeGrid(lossStreak);
    const nextEval = evaluateGrid(nextGrid, currentBet);

    spinningRef.current = true;
    settledColsRef.current = new Set();
    pendingEvalRef.current = nextEval;

    setBalance(nextBalance);
    setLastWin(0);
    setEvaluation(null);
    setShowWinVisuals(false);
    setWinCrush(false);
    setCelebration(null);
    setSpinning(true);
    setGrid(nextGrid);
    setSpinId((id) => id + 1);

    updateBanner(
      free ? `FREE SPIN ${11 - bonusRef.current.remaining}/10` : autoSpinRef.current
        ? turboRef.current
          ? 'Auto Turbo spinning...'
          : 'Auto spinning...'
        : turboRef.current
          ? 'Turbo spin!'
          : 'Good luck!',
    );

    soundEngine.playSpinStart(turboRef.current);
    triggerHaptic(14, hapticsRef.current);
  }, [clearAutoTimer, updateBanner]);

  const scheduleNextAutoSpin = useCallback(
    (delayMs: number) => {
      clearAutoTimer();
      if (!autoSpinRef.current || modalRef.current !== null) return;
      autoTimerRef.current = window.setTimeout(() => {
        autoTimerRef.current = null;
        if (autoSpinRef.current && !spinningRef.current && modalRef.current === null) {
          triggerSpin();
        }
      }, delayMs);
    },
    [clearAutoTimer, triggerSpin],
  );

  // Called at the exact frame a reel touches down for crisp audio + haptic sync
  const handleColumnTouchdown = useCallback((colIndex: number, hasWild: boolean) => {
    soundEngine.playReelStop(colIndex, hasWild);
    triggerHaptic(hasWild ? [12, 24, 16] : 8, hapticsRef.current);
  }, []);

  // Called once a column finishes its elastic settle animation
  const handleColumnSettled = useCallback(
    (colIndex: number) => {
      if (!spinningRef.current) return;
      settledColsRef.current.add(colIndex);
      if (settledColsRef.current.size < 3) return;

      spinningRef.current = false;
      setSpinning(false);

      const res = pendingEvalRef.current;
      pendingEvalRef.current = null;
      if (!res) return;
      onPracticeComplete?.();

      const previous = bonusRef.current;
      let next = previous;
      if (freeSpinRef.current) {
        const collected = Math.min(9, previous.collected + res.wildCount);
        const remaining = Math.max(0, previous.remaining - 1);
        if (collected === 9 && !res.isFullScreen) {
          // Use the existing full-Wild payout for the collection reward.
          const jackpot = evaluateGrid([[5,5,5],[5,5,5],[5,5,5]], betRef.current);
          res.totalWin += jackpot.totalWin;
          res.multiplier += jackpot.multiplier;
          res.celebrationTier = 'super';
        }
        next = { remaining, collected: collected === 9 || remaining === 0 ? 0 : collected };
      } else if (res.hasWildLine && !res.isFullScreen) {
        next = { remaining: 10, collected: 0 };
      }
      const availableCredit = Math.round((PRACTICE_BALANCE_CAP - balanceRef.current) * 100) / 100;
      res.totalWin = Math.min(res.totalWin, availableCredit);
      const credited = Math.round((balanceRef.current + res.totalWin) * 100) / 100;
      const limitedWins = usesLimitedWins(credited, limitedWinsRef.current);
      const modeChanged = limitedWins !== limitedWinsRef.current;
      limitedWinsRef.current = limitedWins;
      if (limitedWins) next = { remaining: 0, collected: 0 };
      bonusRef.current = next;
      setBonus(next);
      practiceLossStreakRef.current = res.totalWin > 0 || modeChanged
        ? 0
        : Math.min(3, practiceLossStreakRef.current + 1);
      setEvaluation(res);

      if (res.totalWin > 0) {
        setBalance(credited);
        setLastWin(res.totalWin);
        setLastSuccessfulWin(res.totalWin);
        setShowWinVisuals(true);

        soundEngine.playWin(res.multiplier, res.isFullScreen);
        soundEngine.playWinCheer();
        triggerHaptic(
          res.celebrationTier ? [20, 45, 30, 45, 35] : [16, 32, 20],
          hapticsRef.current,
        );

        if (res.isFullScreen) {
          updateBanner(`FULL SCREEN ×250! WON ${formatINR(res.totalWin)}`, true);
        } else {
          updateBanner(
            `WIN ${formatINR(res.totalWin)} · ${res.multiplier}×`,
            true,
          );
        }

        if (res.celebrationTier) {
          celebrationOpenRef.current = true;
          const tier = res.celebrationTier;
          const amount = res.totalWin;
          setWinCrush(true);
          celebrationTimerRef.current = window.setTimeout(() => {
            celebrationTimerRef.current = null;
            setCelebration({ tier, amount });
          }, mobileLayout ? 400 : 1600);
          // Auto-spin will resume cleanly when celebration dismisses
          return;
        }

        if (autoSpinRef.current) {
          scheduleNextAutoSpin(turboRef.current ? 460 : 880);
        }
      } else {
        updateBanner(mobileLayout ? 'NO WIN THIS ROUND' : DEFAULT_BANNER_TEXT, false);
        if (autoSpinRef.current) {
          scheduleNextAutoSpin(turboRef.current ? 260 : 540);
        }
      }
    },
    [scheduleNextAutoSpin, updateBanner, onPracticeComplete, mobileLayout],
  );

  const handleDismissCelebration = useCallback(() => {
    celebrationOpenRef.current = false;
    setWinCrush(false);
    setCelebration(null);
    if (autoSpinRef.current) {
      scheduleNextAutoSpin(turboRef.current ? 300 : 520);
    }
  }, [scheduleNextAutoSpin]);

  // Pause auto-spin safely when mobile tab goes into background
  useEffect(() => {
    const onVisibility = () => {
      if (document.hidden && autoSpinRef.current) {
        clearAutoTimer();
        setAutoSpin(false);
        updateBanner('Auto spin paused');
      }
    };
    document.addEventListener('visibilitychange', onVisibility);
    return () => document.removeEventListener('visibilitychange', onVisibility);
  }, [clearAutoTimer, updateBanner]);

  // Cleanup timers and any pending win cheer on unmount.
  useEffect(() => clearAutoTimer, [clearAutoTimer]);
  useEffect(() => () => {
    if (celebrationTimerRef.current !== null) window.clearTimeout(celebrationTimerRef.current);
    soundEngine.stopWinCheer();
  }, []);

  // Bet stepping handlers
  const stepBet = useCallback(
    (delta: number) => {
      soundEngine.unlock();
      if (spinningRef.current || bonusRef.current.remaining > 0 || celebrationOpenRef.current) return;
      setBetIndex((prev) => {
        const next = Math.max(0, Math.min(BETS.length - 1, prev + delta));
        if (next !== prev) {
          soundEngine.playBetStep(delta > 0);
          triggerHaptic(10, hapticsRef.current);
          updateBanner(`Bet ${formatINR(BETS[next])}`);
        }
        return next;
      });
    },
    [updateBanner],
  );

  const toggleTurbo = useCallback(() => {
    soundEngine.unlock();
    setTurbo((prev) => {
      const next = !prev;
      soundEngine.playButtonClick(next ? 620 : 420);
      triggerHaptic(12, hapticsRef.current);
      updateBanner(next ? 'Turbo spin ON' : 'Turbo spin OFF');
      return next;
    });
  }, [updateBanner]);

  const toggleAuto = useCallback(() => {
    soundEngine.unlock();
    setAutoSpin((prev) => {
      const next = !prev;
      soundEngine.playButtonClick(next ? 580 : 390);
      triggerHaptic(12, hapticsRef.current);
      if (next) {
        updateBanner('Auto spin ON');
        if (!spinningRef.current && modalRef.current === null) {
          window.setTimeout(() => {
            if (autoSpinRef.current && !spinningRef.current) {
              triggerSpin();
            }
          }, 80);
        }
      } else {
        clearAutoTimer();
        updateBanner('Auto spin stopped');
      }
      return next;
    });
  }, [clearAutoTimer, triggerSpin, updateBanner]);

  // Desktop keyboard shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (modalRef.current !== null) return;
      if (celebration) {
        if (e.code === 'Space' || e.code === 'Enter' || e.code === 'Escape') {
          e.preventDefault();
          handleDismissCelebration();
        }
        return;
      }
      if (e.code === 'Space' || e.code === 'Enter') {
        e.preventDefault();
        triggerSpin();
      } else if (e.code === 'ArrowUp') {
        e.preventDefault();
        stepBet(1);
      } else if (e.code === 'ArrowDown') {
        e.preventDefault();
        stepBet(-1);
      } else if (e.key === 't' || e.key === 'T') {
        toggleTurbo();
      } else if (e.key === 'a' || e.key === 'A') {
        toggleAuto();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [celebration, handleDismissCelebration, triggerSpin, stepBet, toggleTurbo, toggleAuto]);

  // Smooth touch swipe-down-to-spin & tap-to-slam on the reel window
  const handleReelPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    soundEngine.unlock();
    e.currentTarget.setPointerCapture(e.pointerId);
    swipeRef.current = {
      pointerId: e.pointerId,
      startY: e.clientY,
      maxDeltaY: 0,
      moved: false,
    };
  };

  const handleReelPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const swipe = swipeRef.current;
    if (!swipe || swipe.pointerId !== e.pointerId) return;
    const rawDeltaY = (e.clientY - swipe.startY) / Math.max(0.25, scale);
    if (Math.abs(rawDeltaY) > 10) {
      swipe.moved = true;
    }
    if (rawDeltaY > swipe.maxDeltaY) {
      swipe.maxDeltaY = rawDeltaY;
    }
    if (!spinningRef.current && rawDeltaY > 0) {
      // Soft resistance pull curve
      const resisted = Math.min(38, rawDeltaY * 0.42);
      setPullOffset(resisted);
    }
  };

  const handleReelPointerEnd = (e: React.PointerEvent<HTMLDivElement>) => {
    const swipe = swipeRef.current;
    if (!swipe || swipe.pointerId !== e.pointerId) return;
    swipeRef.current = null;
    setPullOffset(0);

    if (spinningRef.current) {
      // Short tap on reels during spin triggers quick-slam
      if (!swipe.moved || swipe.maxDeltaY < 24) {
        setSlamSignal((s) => s + 1);
        triggerHaptic(10, hapticsRef.current);
      }
      return;
    }

    // Pull down >= 38px on the logical board triggers spin
    if (swipe.maxDeltaY >= 38) {
      soundEngine.playSwipeCue();
      triggerSpin();
    }
  };

  const handleReelPointerCancel = () => {
    swipeRef.current = null;
    setPullOffset(0);
  };

  const handleResetBalance = useCallback(() => {
    soundEngine.playButtonClick(520);
    setBalance(DEFAULT_BALANCE);
    practiceLossStreakRef.current = 0;
    limitedWinsRef.current = false;
    bonusRef.current = { remaining: 0, collected: 0 };
    setBonus(bonusRef.current);
    setLastWin(0);
    setLastSuccessfulWin(0);
    setShowWinVisuals(false);
    updateBanner(`Practice balance reset to ${formatINR(DEFAULT_BALANCE)}`);
  }, [updateBanner]);

  // Tactile press helpers for board hotspots
  const bindPress = (id: string) => ({
    onPointerDown: () => {
      soundEngine.unlock();
      setPressedButton(id);
    },
    onPointerUp: () => setPressedButton(null),
    onPointerLeave: () => setPressedButton(null),
    onPointerCancel: () => setPressedButton(null),
  });

  const hitCells = evaluation?.hitCells ?? new Set<string>();
  const winningLines = evaluation?.winningLines ?? [];
  const isFullScreen = evaluation?.isFullScreen ?? false;
  const characterMood = evaluation ? (evaluation.totalWin > 0 ? 'win' : 'lose') : 'idle';

  const winOverlay = (
    <WinCelebration
      gameSlug={gameSlug}
      tier={celebration?.tier ?? null}
      amount={celebration?.amount ?? 0}
      mobileLayout={mobileLayout}
      autoSpinActive={autoSpin}
      fullEffects={fullEffects}
      onDismiss={handleDismissCelebration}
    />
  );

  return (
    <main
      className={`${fullEffects ? 'tiger-full-effects' : 'tiger-respect-motion'} relative flex h-[100dvh] w-full items-start justify-center overflow-x-hidden overflow-y-auto transition-colors duration-500 ${
        showWinVisuals ? 'tiger-stage-bg-win' : 'tiger-stage-bg'
      }`}
    >
      {/* Subtle ambient crimson-gold glow behind cabinet on wide viewports */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_50%_45%,rgba(255,186,66,0.12)_0%,transparent_58%)]"
      />

      {/* Responsive scaled 674x1462 Tiger Spins Cabinet */}
      <div
        className="relative my-auto shrink-0 overflow-hidden"
        style={{ width: BOARD_WIDTH * scale, height: BOARD_HEIGHT * scale }}
      >
      <div
        className="relative overflow-hidden will-change-transform"
        style={{
          width: BOARD_WIDTH,
          height: BOARD_HEIGHT,
          transform: `scale(${scale})`,
          transformOrigin: 'top left',
        }}
      >
        <picture className="pointer-events-none absolute inset-0 select-none">
          <source media={MOBILE_LAYOUT_MEDIA} srcSet={ASSETS.mobileBoard} />
          <img src={ASSETS.board} alt="Tiger Spins Arcade Cabinet" draggable={false} fetchPriority="high" className="h-full w-full" />
        </picture>

        <div aria-hidden="true" className="tiger-top-scene pointer-events-none absolute inset-x-0 top-0 overflow-hidden" style={{height: REEL_TOP}}>
          <div className="absolute inset-0" style={{visibility: mobileLayout && celebration ? 'hidden' : 'visible'}}>
            <CabinetCharacter gameSlug={gameSlug} mood={characterMood} fullEffects={fullEffects} hasSpun={hasSpun} />
          </div>
        </div>

        {/* Cover baked-in symbols and control artwork; only live SVG icons are visible. */}
        <div aria-hidden="true" className="pointer-events-none absolute" style={{top: REEL_TOP, left: REEL_LEFT, width: REELS_TOTAL_WIDTH, height: REEL_HEIGHT, borderRadius: 12, background: 'linear-gradient(90deg,#d9a96b,#fff2ce 12%,#fce9bb 88%,#d9a96b)'}} />
        {Object.entries(HOTSPOTS).map(([key, rect]) => (
          <div key={key} aria-hidden="true" className="pointer-events-none absolute" style={{...rect, borderRadius: '50%', background: 'radial-gradient(ellipse at 50% 35%, #8d291b, #4b100c 75%)', boxShadow: key === 'settings' ? 'none' : '0 0 0 3px #a76b32'}} />
        ))}
        {/* 3 Fluid Physics Reel Columns */}
        <div
          className="absolute flex"
          style={{
            top: REEL_TOP,
            left: REEL_LEFT,
            gap: REEL_GAP,
          }}
        >
          {[0, 1, 2].map((colIndex) => (
            <ReelColumn
              key={colIndex}
              colIndex={colIndex}
              symbols={grid[colIndex]}
              spinId={spinId}
              turbo={turbo}
              slamSignal={slamSignal}
              pullOffset={pullOffset}
              hitCells={hitCells}
              showWin={showWinVisuals}
              winCrush={winCrush}
              fullEffects={fullEffects}
              onColumnTouchdown={handleColumnTouchdown}
              onColumnSettled={handleColumnSettled}
            />
          ))}
        </div>

        {/* Animated Winning Paylines & Full-Screen Banner */}
        <PaylineOverlay
          winningLines={winningLines}
          isFullScreen={isFullScreen}
          visible={showWinVisuals}
          holdLine={winCrush}
        />

        {/* Touch Gesture Layer over Reels (Swipe Down to Spin / Tap to Quick-Slam) */}
        <div
          role="presentation"
          onPointerDown={handleReelPointerDown}
          onPointerMove={handleReelPointerMove}
          onPointerUp={handleReelPointerEnd}
          onPointerCancel={handleReelPointerCancel}
          className="absolute z-[25] cursor-grab touch-none active:cursor-grabbing"
          style={{
            top: REEL_TOP,
            left: REEL_LEFT,
            width: REELS_TOTAL_WIDTH,
            height: REEL_HEIGHT,
          }}
        />

        {/* Status Banner */}
        <div
          key={bannerKey}
          aria-live="polite"
          className={`animate-banner-pop font-cabinet-serif pointer-events-none absolute text-center text-[25px] font-bold italic leading-tight tracking-tight ${
            bannerIsWin ? 'tiger-banner-win' : 'tiger-banner-text'
          }`}
          style={{
            top: 960,
            left: 50,
            width: 574,
          }}
        >
          {bonus.remaining > 0 ? `FREE SPINS: ${bonus.remaining}/10 · WILD: ${bonus.collected}/9` : bannerText}
        </div>

        {/* Win decoration */}
        {!mobileLayout && (
          <img src="/assets/icons/Tiger%20Spin%20Icons/gold_ingot.png.svg" alt="" className="tiger-desktop-win-decoration pointer-events-none absolute object-contain" style={{left: 488, top: 1023, width: 48, height: 48}} />
        )}
        {/* Credits, Bet, Win Readouts */}
        <div
          aria-label={`Balance ${formatINR(balance)}`}
          className="tiger-money-text pointer-events-none absolute text-center text-[22px] font-extrabold leading-none"
          style={{ top: 1080, left: 42, width: 176 }}
        >
          {formatINR(animatedBalance)}
        </div>
        <div
          aria-label={`Current bet ${formatINR(bet)}`}
          className="tiger-money-text pointer-events-none absolute text-center text-[22px] font-extrabold leading-none"
          style={{ top: 1080, left: 264, width: 176 }}
        >
          {formatINR(bet)}
        </div>
        <div
          aria-label={`${mobileLayout ? 'Last successful win' : 'Last win'} ${formatINR(mobileLayout ? lastSuccessfulWin : lastWin)}`}
          title={mobileLayout ? 'Last successful win' : undefined}
          className={`tiger-money-text pointer-events-none absolute text-center text-[22px] font-extrabold leading-none transition-transform duration-200 ${
            showWinVisuals && lastWin > 0 ? 'scale-105 text-[#fff7b2]' : ''
          }`}
          style={{ top: 1080, left: 487, width: 176 }}
        >
          {formatINR(mobileLayout ? lastSuccessfulWin : animatedWin)}
        </div>

        {/* === INTERACTIVE BOARD HOTSPOTS (aligned pixel-for-pixel to board.webp) === */}

        {/* Pause Button */}
        <button
          type="button"
          aria-label="Pause game"
          {...bindPress('pause')}
          onClick={() => {
            soundEngine.playButtonClick(440);
            triggerHaptic(10, hapticsEnabled);
            clearAutoTimer();
            setAutoSpin(false);
            setModal('pause');
          }}
          className={`absolute z-30 cursor-pointer rounded-full border-0 bg-transparent transition-transform duration-100 focus-visible:outline-4 focus-visible:outline-[#ffd56b] ${
            pressedButton === 'pause'
              ? 'scale-95 bg-[#ffe07a]/20 shadow-[inset_0_0_24px_rgba(255,220,110,0.6)]'
              : ''
          }`}
          style={HOTSPOTS.pause}
        >
          <img src="/assets/icons/back_icon.png" alt="" draggable={false} className="pointer-events-none absolute inset-[8%] h-[84%] w-[84%] object-contain" />
        </button>

        {/* Settings Button */}
        <button
          type="button"
          aria-label="Open settings and paytable"
          {...bindPress('settings')}
          onClick={() => {
            soundEngine.playButtonClick(500);
            triggerHaptic(10, hapticsEnabled);
            setModal('settings');
          }}
          className={`absolute z-30 cursor-pointer rounded-full border-0 bg-transparent transition-transform duration-100 focus-visible:outline-4 focus-visible:outline-[#ffd56b] ${
            pressedButton === 'settings'
              ? 'scale-95 bg-[#ffe07a]/20 shadow-[inset_0_0_24px_rgba(255,220,110,0.6)]'
              : ''
          }`}
          style={HOTSPOTS.settings}
        >
          <img src="/assets/icons/settings_icon.png" alt="" draggable={false} className="pointer-events-none absolute inset-0 block h-full w-full object-contain object-center" style={{ clipPath: 'circle(44% at 48% 48%)', WebkitClipPath: 'circle(44% at 48% 48%)', transform: 'translate(2%, 2%) scale(1.13)' }} />
        </button>

        {/* Turbo Toggle Button */}
        <button
          type="button"
          aria-label={turbo ? 'Disable turbo spin' : 'Enable turbo spin'}
          aria-pressed={turbo}
          {...bindPress('turbo')}
          onClick={toggleTurbo}
          className={`absolute z-30 cursor-pointer rounded-full border-0 bg-transparent transition-transform duration-100 focus-visible:outline-4 focus-visible:outline-[#ffd56b] ${
            pressedButton === 'turbo' ? 'scale-[0.92]' : ''
          }`}
          style={HOTSPOTS.turbo}
        >
          <img src="/assets/icons/Tiger%20Spin%20Icons/turbo.png.svg" alt="" draggable={false} className="pointer-events-none absolute inset-[8%] h-[84%] w-[84%] object-contain" />
          {turbo && (
            <>
              <span
                aria-hidden="true"
                className="animate-pulse-ring pointer-events-none absolute -inset-1 rounded-full border-[4px] border-[#ffd659] shadow-[0_0_22px_rgba(255,204,54,0.9),inset_0_0_16px_rgba(255,214,89,0.45)]"
              />
              <span
                aria-hidden="true"
                className="pointer-events-none absolute -bottom-3 left-1/2 -translate-x-1/2 rounded-full border border-[#ffe89a] bg-[#8f2606] px-2.5 py-0.5 text-[13px] font-black tracking-wider text-[#fff4b8] shadow-md"
              >
                ON
              </span>
            </>
          )}
          {pressedButton === 'turbo' && (
            <span
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 rounded-full bg-[#ffe58f]/25"
            />
          )}
        </button>

        {/* Decrease Bet Button */}
        <button
          type="button"
          aria-label="Decrease bet"
          disabled={spinning || bonus.remaining > 0 || betIndex === 0}
          {...bindPress('minus')}
          onClick={() => stepBet(-1)}
          className={`absolute z-30 cursor-pointer rounded-full border-0 bg-transparent transition-transform duration-100 disabled:cursor-not-allowed focus-visible:outline-4 focus-visible:outline-[#ffd56b] ${
            pressedButton === 'minus'
              ? 'scale-[0.92] bg-[#ffe07a]/22 shadow-[inset_0_0_22px_rgba(255,220,110,0.55)]'
              : ''
          }`}
          style={HOTSPOTS.minus}
        >
          <img src="/assets/icons/Tiger%20Spin%20Icons/minus.png.svg" alt="" draggable={false} className="pointer-events-none absolute inset-[8%] h-[84%] w-[84%] object-contain" />
        </button>

        {/* Main Spin Button */}
        <button
          type="button"
          aria-label={spinning ? 'Quick stop reels' : 'Spin reels'}
          {...bindPress('spin')}
          onClick={triggerSpin}
          className="tiger-spin-button absolute z-30 cursor-pointer rounded-full border-0 bg-transparent touch-manipulation focus-visible:outline-4 focus-visible:outline-[#ffd56b]"
          style={{ ...HOTSPOTS.spin, touchAction: 'manipulation', WebkitTapHighlightColor: 'transparent' }}
        >
          <img src="/assets/icons/Tiger%20Spin%20Icons/spin.png.svg" alt="" draggable={false} className={`pointer-events-none absolute inset-[6%] h-[88%] w-[88%] object-contain transition-transform duration-100 ${pressedButton === 'spin' ? 'scale-[0.94]' : ''}`} />
          {spinning && (
            <span
              aria-hidden="true"
              className={`pointer-events-none absolute -inset-2 rounded-full border-[5px] border-transparent border-t-[#fff5b8] border-r-[#ffbd2e] shadow-[0_0_26px_rgba(255,198,58,0.85)] ${
                turbo ? 'animate-spin-orbit-fast' : 'animate-spin-orbit'
              }`}
            />
          )}
          {pressedButton === 'spin' && (
            <span
              aria-hidden="true"
              className="pointer-events-none absolute inset-1 rounded-full bg-[radial-gradient(circle,rgba(255,244,180,0.42)_0%,rgba(255,190,48,0.12)_65%,transparent_100%)]"
            />
          )}
        </button>

        {/* Increase Bet Button */}
        <button
          type="button"
          aria-label="Increase bet"
          disabled={spinning || bonus.remaining > 0 || betIndex === BETS.length - 1}
          {...bindPress('plus')}
          onClick={() => stepBet(1)}
          className={`absolute z-30 cursor-pointer rounded-full border-0 bg-transparent transition-transform duration-100 disabled:cursor-not-allowed focus-visible:outline-4 focus-visible:outline-[#ffd56b] ${
            pressedButton === 'plus'
              ? 'scale-[0.92] bg-[#ffe07a]/22 shadow-[inset_0_0_22px_rgba(255,220,110,0.55)]'
              : ''
          }`}
          style={HOTSPOTS.plus}
        >
          <img src="/assets/icons/Tiger%20Spin%20Icons/plus.png.svg" alt="" draggable={false} className="pointer-events-none absolute inset-[8%] h-[84%] w-[84%] object-contain" />
        </button>

        {/* Auto-Spin Toggle Button */}
        <button
          type="button"
          aria-label={autoSpin ? 'Stop auto spin' : 'Start auto spin'}
          aria-pressed={autoSpin}
          {...bindPress('auto')}
          onClick={toggleAuto}
          className={`absolute z-30 cursor-pointer rounded-full border-0 bg-transparent transition-transform duration-100 focus-visible:outline-4 focus-visible:outline-[#ffd56b] ${
            pressedButton === 'auto' ? 'scale-[0.92]' : ''
          }`}
          style={HOTSPOTS.auto}
        >
          <img src="/assets/icons/Tiger%20Spin%20Icons/auto.png.svg" alt="" draggable={false} className="pointer-events-none absolute inset-[8%] h-[84%] w-[84%] object-contain" />
          {autoSpin && (
            <>
              <span
                aria-hidden="true"
                className="animate-pulse-ring pointer-events-none absolute -inset-1 rounded-full border-[4px] border-[#8cf8b0] shadow-[0_0_22px_rgba(104,245,154,0.85),inset_0_0_16px_rgba(140,248,176,0.4)]"
              />
              <span
                aria-hidden="true"
                className="pointer-events-none absolute -bottom-3 left-1/2 -translate-x-1/2 rounded-full border border-[#b4ffd0] bg-[#14592c] px-2.5 py-0.5 text-[13px] font-black tracking-wider text-[#e2ffec] shadow-md"
              >
                STOP
              </span>
            </>
          )}
          {pressedButton === 'auto' && (
            <span
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 rounded-full bg-[#ffe58f]/25"
            />
          )}
        </button>

        {!mobileLayout && winOverlay}
      </div>
      </div>

      {mobileLayout && celebration && (
        <div className="fixed inset-0 z-[100] grid place-items-center overflow-hidden bg-[#2a100a]">
          <div
            className="relative"
            style={{ width: BOARD_WIDTH * winViewportScale, height: BOARD_HEIGHT * winViewportScale }}
          >
            <div
              className="absolute left-0 top-0 origin-top-left"
              style={{ width: BOARD_WIDTH, height: BOARD_HEIGHT, transform: `scale(${winViewportScale})` }}
            >
              {winOverlay}
            </div>
          </div>
        </div>
      )}

      {/* Native-scale Mobile-Friendly Modals (Pause, Settings, Paytable, Low Balance) */}
      <GameModal
        modal={modal}
        soundEnabled={soundEnabled}
        musicEnabled={musicEnabled}
        onToggleMusic={onToggleMusic}
        turbo={turbo}
        hapticsEnabled={hapticsEnabled}
        fullEffects={fullEffects}
        onToggleFullEffects={() => setFullEffects(value => !value)}
        onClose={() => setModal(null)}
        onOpenPaytable={() => {
          soundEngine.playButtonClick(560);
          setModal('paytable');
        }}
        onBackToSettings={() => {
          soundEngine.playButtonClick(460);
          setModal('settings');
        }}
        onToggleSound={() => {
          setSoundEnabled((prev) => {
            const next = !prev;
            soundEngine.setEnabled(next);
            if (next) soundEngine.playButtonClick(540);
            triggerHaptic(10, hapticsEnabled);
            return next;
          });
        }}
        onToggleTurbo={toggleTurbo}
        onToggleHaptics={() => {
          setHapticsEnabled((prev) => {
            const next = !prev;
            soundEngine.playButtonClick(next ? 540 : 400);
            if (next) triggerHaptic(14, true);
            return next;
          });
        }}
        onLobby={onLobby}
        lobbyDisabled={spinning || !!celebration || winCrush || bonus.remaining > 0}
        onResetBalance={handleResetBalance}
      />
    </main>
  );
}

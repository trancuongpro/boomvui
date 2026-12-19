import React, { useEffect, useRef, useState } from 'react';
import {
  Bomb,
  Flame,
  Footprints,
  Hand,
  Heart,
  RotateCcw,
  Shield,
  Sparkles,
  Trophy,
} from 'lucide-react';
import { soundEngine } from '../audio/soundEngine';
import { MONSTER_SPECIES } from '../data/botsAndMaps';
import {
  ArenaEngine,
  ScreenOverlayTag,
} from '../three/arenaEngine';
import {
  CombatantHudState,
  MapConfig,
  MatchSummary,
  PlayerProfile,
} from '../types/game';
import { FireworksOverlay } from './FireworksOverlay';
import { GoldCoinIcon } from './GoldCoinIcon';

interface BattleArenaProps {
  map: MapConfig;
  profile: PlayerProfile;
  isFullscreen: boolean;
  soundEnabled: boolean;
  onToggleFullscreen: () => void;
  onToggleSound: () => void;
  onMatchFinished: (summary: MatchSummary) => void;
  onExitToLobby: () => void;
  onPlayAgain: () => void;
}

function formatClock(sec: number): string {
  const s = Math.max(0, Math.ceil(sec));
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return `${String(m).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
}

export const BattleArena: React.FC<BattleArenaProps> = ({
  map,
  profile,
  onMatchFinished,
  onExitToLobby,
  onPlayAgain,
}) => {
  const canvasMountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<ArenaEngine | null>(null);

  const [timeRemaining, setTimeRemaining] = useState(5 * 60);
  const [bombRain, setBombRain] = useState(false);
  const [announcement, setAnnouncement] = useState<string | null>(null);
  const [combatants, setCombatants] = useState<CombatantHudState[]>([]);
  const [tags, setTags] = useState<ScreenOverlayTag[]>([]);
  const [summary, setSummary] = useState<MatchSummary | null>(null);

  // Mobile / Touch detection (Android / iOS / iPadOS / coarse pointer)
  const [isTouchDevice, setIsTouchDevice] = useState(() => {
    if (typeof window === 'undefined') return false;
    return (
      /Android|iPhone|iPad|iPod/i.test(navigator.userAgent) ||
      (navigator.maxTouchPoints > 0 && /Macintosh|Mobile|Tablet|Android/i.test(navigator.userAgent)) ||
      window.matchMedia?.('(pointer: coarse)').matches ||
      ('ontouchstart' in window && window.innerWidth <= 1280)
    );
  });

  // Virtual Joystick state
  const joyBaseRef = useRef<HTMLDivElement | null>(null);
  const [joyKnob, setJoyKnob] = useState({ x: 0, y: 0 });
  const joyTouchIdRef = useRef<number | null>(null);

  const onMatchFinishedRef = useRef(onMatchFinished);
  onMatchFinishedRef.current = onMatchFinished;
  const onExitToLobbyRef = useRef(onExitToLobby);
  onExitToLobbyRef.current = onExitToLobby;
  const profileRef = useRef(profile);
  profileRef.current = profile;

  // Detect dynamic touch input if a tablet/hybrid receives a touch event
  useEffect(() => {
    if (isTouchDevice) return;
    const onFirstTouch = () => setIsTouchDevice(true);
    window.addEventListener('touchstart', onFirstTouch, { once: true, passive: true });
    return () => window.removeEventListener('touchstart', onFirstTouch);
  }, [isTouchDevice]);

  // PC Alt+X & Android Back-Swipe (popstate + edge-swipe fallback) to exit match mid-game
  useEffect(() => {
    let exited = false;
    let poppedByBack = false;
    let pushedHistory = false;
    const isAndroid = /Android/i.test(navigator.userAgent);

    const exitMatchNow = () => {
      if (exited) return;
      exited = true;
      soundEngine.stopMusic();
      soundEngine.playUiClick();
      onExitToLobbyRef.current();
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.altKey && e.key.toLowerCase() === 'x') {
        e.preventDefault();
        exitMatchNow();
      }
    };

    const handlePopState = () => {
      poppedByBack = true;
      exitMatchNow();
    };

    // Push a guard state on Android/mobile so system Back swipe exits the match cleanly
    if (isAndroid || isTouchDevice) {
      try {
        window.history.pushState({ boomArenaActive: true }, '');
        pushedHistory = true;
      } catch {
        pushedHistory = false;
      }
      window.addEventListener('popstate', handlePopState);
    }

    // Fallback Android edge-back swipe listener (starts right at extreme left/right screen border)
    let edgeStartX: number | null = null;
    let edgeStartY = 0;
    const handleTouchStartEdge = (e: TouchEvent) => {
      if (!isAndroid || e.touches.length !== 1) return;
      const t = e.touches[0];
      const nearLeft = t.clientX <= 20;
      const nearRight = t.clientX >= window.innerWidth - 20;
      if (nearLeft || nearRight) {
        edgeStartX = t.clientX;
        edgeStartY = t.clientY;
      } else {
        edgeStartX = null;
      }
    };
    const handleTouchEndEdge = (e: TouchEvent) => {
      if (edgeStartX === null || e.changedTouches.length === 0) return;
      const t = e.changedTouches[0];
      const dx = Math.abs(t.clientX - edgeStartX);
      const dy = Math.abs(t.clientY - edgeStartY);
      const movedInward =
        edgeStartX <= 20 ? t.clientX - edgeStartX > 72 : edgeStartX - t.clientX > 72;
      edgeStartX = null;
      if (movedInward && dx > 72 && dy < 48) {
        exitMatchNow();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    if (isAndroid) {
      window.addEventListener('touchstart', handleTouchStartEdge, { passive: true });
      window.addEventListener('touchend', handleTouchEndEdge, { passive: true });
    }

    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      if (isAndroid || isTouchDevice) {
        window.removeEventListener('popstate', handlePopState);
        if (pushedHistory && !poppedByBack && window.history.state?.boomArenaActive) {
          window.history.back();
        }
      }
      if (isAndroid) {
        window.removeEventListener('touchstart', handleTouchStartEdge);
        window.removeEventListener('touchend', handleTouchEndEdge);
      }
    };
  }, [isTouchDevice]);

  // Force fullscreen on entry across PC, Android, iOS (and re-request on first touch if needed)
  useEffect(() => {
    const enterFs = () => {
      if (!document.fullscreenElement) {
        document.documentElement.requestFullscreen?.().catch(() => {});
      }
      const orient = screen.orientation as ScreenOrientation & {
        lock?: (orientation: string) => Promise<void>;
      };
      orient?.lock?.('landscape').catch(() => {});
    };
    enterFs();
    window.addEventListener('pointerdown', enterFs, { once: true });
    return () => {
      window.removeEventListener('pointerdown', enterFs);
    };
  }, []);

  useEffect(() => {
    const container = canvasMountRef.current;
    if (!container) return;

    const engine = new ArenaEngine(container, map, profileRef.current, {
      onHudUpdate: (data) => {
        setTimeRemaining(data.timeRemainingSec);
        setBombRain(data.bombRainActive);
        setAnnouncement(data.announcement);
        setCombatants(data.combatants);
        setTags(data.tags);
      },
      onMatchEnd: (res) => {
        setTags([]);
        setSummary(res);
        soundEngine.startVictoryMusic();
        onMatchFinishedRef.current(res);
      },
    });
    engineRef.current = engine;

    return () => {
      engine.dispose();
      engineRef.current = null;
    };
  }, [map]);

  const playerState = combatants.find((c) => c.isPlayer);
  const activeMount = playerState?.mountId
    ? MONSTER_SPECIES[playerState.mountId]
    : null;

  const updateJoystickFromPoint = (clientX: number, clientY: number) => {
    const base = joyBaseRef.current;
    if (!base) return;
    const rect = base.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const maxR = rect.width * 0.38;
    let dx = clientX - cx;
    let dy = clientY - cy;
    const dist = Math.hypot(dx, dy);
    if (dist > maxR) {
      dx = (dx / dist) * maxR;
      dy = (dy / dist) * maxR;
    }
    setJoyKnob({ x: dx, y: dy });
    engineRef.current?.setJoystickVector(dx / maxR, dy / maxR);
  };

  return (
    <div className="fixed inset-0 w-screen h-[100dvh] overflow-hidden bg-slate-950 animate-screen-in">
      {/* Edge-to-Edge 2.5D Arena Canvas */}
      <div ref={canvasMountRef} className="w-full h-full" />

      {/* Screen-Projected Floating Character Tags */}
      <div className="pointer-events-none fixed inset-0 z-10 overflow-hidden">
        {tags.map((t) => {
          if (!t.visible) return null;
          return (
            <div
              key={t.id}
              className="absolute -translate-x-1/2 -translate-y-full flex flex-col items-center gap-0.5"
              style={{
                left: `${t.screenX}px`,
                top: `${t.screenY}px`,
                opacity: t.invisible ? 0.45 : 1,
              }}
            >
              <div
                className={`px-2 py-0.5 rounded text-[11px] font-bold whitespace-nowrap shadow ${
                  t.isPlayer
                    ? 'bg-amber-400 text-slate-950'
                    : 'bg-slate-900/80 text-white border border-white/15'
                }`}
              >
                {t.name}
                {t.hasArmor ? ' · Giáp' : ''}
              </div>
              <div className="flex items-center gap-0.5">
                <div className="w-10 h-1.5 rounded-full bg-slate-900/85 overflow-hidden border border-white/25">
                  <div
                    className={`h-full transition-all ${
                      t.hp >= 2 ? 'bg-emerald-400 w-full' : 'bg-amber-400 w-1/2'
                    }`}
                  />
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Minimal Top-Corner Match Timer & 4-Player Status ONLY (No Exit/Fullscreen Bar!) */}
      <div className="pointer-events-none fixed top-2 left-2 right-2 z-20 flex items-start justify-between gap-2">
        <div className="rounded-xl bg-slate-950/65 border border-white/15 px-3 py-1.5 shadow">
          <span
            className={`font-mono-num text-base sm:text-lg font-extrabold ${
              bombRain ? 'text-rose-400' : 'text-amber-300'
            }`}
          >
            {bombRain ? 'MƯA BOM!' : formatClock(timeRemaining)}
          </span>
        </div>

        <div className="flex items-center gap-1.5">
          {combatants.map((c) => (
            <div
              key={c.id}
              className={`rounded-lg px-2.5 py-1 border text-[11px] ${
                !c.alive
                  ? 'bg-slate-950/45 border-white/10 opacity-45'
                  : c.isPlayer
                    ? 'bg-amber-950/75 border-amber-400/60'
                    : 'bg-slate-950/65 border-white/15'
              }`}
            >
              <div className="flex items-center gap-1.5 font-bold text-white">
                <span className="truncate max-w-[72px]">{c.name}</span>
                <Heart
                  className={`w-3 h-3 shrink-0 ${
                    c.hp >= 2
                      ? 'text-rose-400 fill-rose-400'
                      : c.hp === 1
                        ? 'text-amber-400'
                        : 'text-slate-600'
                  }`}
                />
                {c.hasArmor && <Shield className="w-3 h-3 text-sky-400 shrink-0" />}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Transient Event Announcement / Spectate Status */}
      {!summary && (announcement || (playerState && !playerState.alive)) && (
        <div className="pointer-events-none fixed top-14 left-1/2 -translate-x-1/2 z-20 rounded-xl bg-slate-950/85 border border-amber-400/50 px-4 py-1.5 text-xs sm:text-sm font-bold text-amber-200 shadow-xl text-center max-w-[90vw]">
          {announcement ??
            'Bạn đã bị loại · Đang chờ người sống sót cuối cùng!'}
        </div>
      )}

      {/* Bottom Compact Player Stats & Active Mount Skill */}
      {playerState && !summary && (
        <div className="pointer-events-auto fixed bottom-2 left-1/2 -translate-x-1/2 z-20 flex items-center gap-3 rounded-xl bg-slate-950/75 border border-white/15 px-3.5 py-1.5 text-xs shadow-xl">
          <div className="flex items-center gap-1 text-sky-300 font-bold">
            <Bomb className="w-3.5 h-3.5" />
            <span className="font-mono-num">{playerState.bombMax}/6</span>
          </div>
          <div className="flex items-center gap-1 text-orange-400 font-bold">
            <Flame className="w-3.5 h-3.5" />
            <span className="font-mono-num">{playerState.bombRange}/6</span>
          </div>
          <div className="flex items-center gap-1 text-emerald-300 font-bold">
            <Footprints className="w-3.5 h-3.5" />
            <span className="font-mono-num">+{playerState.speedTier}</span>
          </div>
          {playerState.hasGlove && (
            <button
              type="button"
              onClick={() => engineRef.current?.triggerPlayerThrowBomb()}
              className="flex items-center gap-1 rounded-lg bg-amber-500/90 hover:bg-amber-400 px-2.5 py-1 font-bold text-slate-950 cursor-pointer whitespace-nowrap"
            >
              <Hand className="w-3.5 h-3.5" />
              <span>Ném Bom (F)</span>
            </button>
          )}
          {activeMount && (
            <button
              type="button"
              onClick={() => engineRef.current?.triggerPlayerSkill()}
              disabled={playerState.mountSkillCooldown > 0}
              className="flex items-center gap-1 rounded-lg bg-violet-600 hover:bg-violet-500 disabled:bg-slate-800 px-2.5 py-1 font-bold text-white cursor-pointer whitespace-nowrap"
            >
              <Sparkles className="w-3.5 h-3.5 text-amber-300" />
              <span>
                {activeMount.skillName} (E)
                {playerState.mountSkillCooldown > 0
                  ? ` · ${Math.ceil(playerState.mountSkillCooldown)}s`
                  : ''}
              </span>
            </button>
          )}
        </div>
      )}

      {/* Mobile / Touch Controls (Android / iOS) */}
      {isTouchDevice && !summary && (
        <>
          <div
            ref={joyBaseRef}
            onTouchStart={(e) => {
              e.stopPropagation();
              const t = e.changedTouches[0];
              joyTouchIdRef.current = t.identifier;
              updateJoystickFromPoint(t.clientX, t.clientY);
            }}
            onTouchMove={(e) => {
              e.stopPropagation();
              for (let i = 0; i < e.changedTouches.length; i++) {
                const t = e.changedTouches[i];
                if (t.identifier === joyTouchIdRef.current) {
                  updateJoystickFromPoint(t.clientX, t.clientY);
                }
              }
            }}
            onTouchEnd={() => {
              joyTouchIdRef.current = null;
              setJoyKnob({ x: 0, y: 0 });
              engineRef.current?.setJoystickVector(0, 0);
            }}
            onTouchCancel={() => {
              joyTouchIdRef.current = null;
              setJoyKnob({ x: 0, y: 0 });
              engineRef.current?.setJoystickVector(0, 0);
            }}
            className="fixed bottom-5 left-5 z-30 w-28 h-28 rounded-full bg-slate-900/60 border-2 border-white/35 flex items-center justify-center touch-none select-none shadow-2xl"
          >
            <div
              className="w-12 h-12 rounded-full bg-gradient-to-br from-amber-300 to-orange-500 border-2 border-white shadow-lg pointer-events-none"
              style={{
                transform: `translate(${joyKnob.x}px, ${joyKnob.y}px)`,
              }}
            />
          </div>

          <div className="fixed bottom-4 right-4 z-30 flex items-end gap-2.5 touch-none select-none">
            <button
              type="button"
              disabled={!playerState?.hasGlove}
              onTouchStart={(e) => {
                e.preventDefault();
                e.stopPropagation();
                if (playerState?.hasGlove) {
                  engineRef.current?.triggerPlayerThrowBomb();
                }
              }}
              onClick={() => {
                if (playerState?.hasGlove) {
                  engineRef.current?.triggerPlayerThrowBomb();
                }
              }}
              className={`w-14 h-14 rounded-full border-2 font-extrabold text-[10px] flex flex-col items-center justify-center shadow-2xl transition-transform ${
                playerState?.hasGlove
                  ? 'bg-amber-500/95 active:scale-95 border-white/75 text-slate-950'
                  : 'bg-slate-900/60 border-white/20 text-slate-400 opacity-65'
              }`}
            >
              <Hand className="w-4 h-4 mb-0.5" />
              <span>Ném</span>
            </button>

            <button
              type="button"
              disabled={!activeMount || (playerState?.mountSkillCooldown ?? 0) > 0}
              onTouchStart={(e) => {
                e.preventDefault();
                e.stopPropagation();
                if (activeMount) {
                  engineRef.current?.triggerPlayerSkill();
                }
              }}
              onClick={() => {
                if (activeMount) {
                  engineRef.current?.triggerPlayerSkill();
                }
              }}
              className={`w-14 h-14 rounded-full border-2 font-bold text-[10px] flex flex-col items-center justify-center shadow-2xl transition-transform ${
                activeMount
                  ? 'bg-violet-600/95 active:scale-95 disabled:opacity-55 border-white/65 text-white'
                  : 'bg-slate-900/60 border-white/20 text-slate-400 opacity-65'
              }`}
            >
              <Sparkles className="w-4 h-4 mb-0.5" />
              <span>
                {activeMount && (playerState?.mountSkillCooldown ?? 0) > 0
                  ? `${Math.ceil(playerState!.mountSkillCooldown)}s`
                  : 'Kỹ năng'}
              </span>
            </button>

            <button
              type="button"
              onTouchStart={(e) => {
                e.preventDefault();
                e.stopPropagation();
                engineRef.current?.triggerPlayerBomb();
              }}
              onClick={() => engineRef.current?.triggerPlayerBomb()}
              className="w-20 h-20 rounded-full bg-gradient-to-br from-rose-500 to-orange-600 active:scale-95 border-4 border-white/65 text-white font-extrabold text-xs flex flex-col items-center justify-center shadow-2xl"
            >
              <Bomb className="w-7 h-7 mb-0.5" />
              <span>ĐẶT BOM</span>
            </button>
          </div>
        </>
      )}

      {/* End-of-Match Summary Modal with Bottom-Up Fireworks */}
      {summary && (
        <>
          <div className="fixed inset-0 z-40 flex items-center justify-center bg-slate-950/75 p-4 animate-screen-in">
            <div className="w-full max-w-xl rounded-2xl bg-gradient-to-b from-slate-800/95 to-slate-900/95 border border-amber-400/50 p-6 shadow-2xl">
              <div className="flex flex-col items-center text-center mb-5">
                <div className="w-14 h-14 rounded-2xl bg-amber-400/20 border border-amber-400/50 flex items-center justify-center mb-3">
                  <Trophy className="w-8 h-8 text-amber-300" />
                </div>
                <h2 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-amber-300 leading-tight drop-shadow">
                  {summary.isDraw
                    ? 'HÒA! CẢ 4 CÙNG BỊ LOẠI'
                    : summary.results[0]?.isPlayer
                      ? 'CHIẾN THẮNG!'
                      : summary.results[0]?.placement === 2 && summary.results[0]?.isTied
                        ? 'ĐỒNG HẠNG NHÌ!'
                        : `${summary.results[0]?.name} Thắng!`}
                </h2>
                <p className="text-xs text-sky-200 mt-1">
                  Bản đồ {summary.mapName} · Thời gian{' '}
                  {formatClock(summary.durationSec)}
                  {summary.isDraw ? ' · Chơi lại huề!' : ''}
                  {summary.bombRainTriggered ? ' · Có Mưa Bom 8 Ô' : ''}
                </p>
              </div>

              <div className="rounded-xl bg-slate-950/65 border border-white/10 overflow-hidden mb-5">
                <table className="w-full text-left text-xs sm:text-sm">
                  <thead>
                    <tr className="border-b border-white/10 text-slate-400">
                      <th className="py-2.5 px-3">Hạng</th>
                      <th className="py-2.5 px-3">Chiến Binh</th>
                      <th className="py-2.5 px-3 text-center">Hạ Gục</th>
                      <th className="py-2.5 px-3 text-right">Thưởng Vàng</th>
                    </tr>
                  </thead>
                  <tbody>
                    {summary.results.map((r) => (
                      <tr
                        key={r.id}
                        className={`border-b border-white/5 last:border-none ${
                          r.isPlayer ? 'bg-amber-400/15 font-bold' : ''
                        }`}
                      >
                        <td className="py-2.5 px-3 font-mono-num text-amber-300 whitespace-nowrap">
                          {summary.isDraw
                            ? 'Hòa'
                            : `#${r.placement}${r.isTied ? ' (Đồng hạng)' : ''}`}
                        </td>
                        <td className="py-2.5 px-3 text-white">
                          {r.name}
                          {r.isPlayer ? ' (Bạn)' : ''}
                        </td>
                        <td className="py-2.5 px-3 text-center font-mono-num text-sky-200">
                          {r.kills}
                        </td>
                        <td className="py-2.5 px-3 text-right">
                          <span className="inline-flex items-center gap-1 font-mono-num font-bold text-amber-300">
                            <GoldCoinIcon size={16} />+{r.goldReward}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="flex items-center justify-between bg-slate-950/50 rounded-xl px-4 py-2.5 mb-5 text-sm">
                <span className="text-slate-300">Tổng Vàng Hiện Có:</span>
                <span className="inline-flex items-center gap-2 font-mono-num font-bold text-amber-300 text-base">
                  <GoldCoinIcon size={22} />
                  {summary.playerGoldAfter.toLocaleString('vi-VN')} vàng
                </span>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => {
                    soundEngine.stopMusic();
                    soundEngine.playUiClick();
                    onExitToLobby();
                  }}
                  className="rounded-xl bg-slate-700 hover:bg-slate-600 text-white font-bold py-3 text-sm cursor-pointer"
                >
                  Về Kho Đồ
                </button>
                <button
                  type="button"
                  onClick={() => {
                    soundEngine.stopMusic();
                    soundEngine.playUiClick();
                    onPlayAgain();
                  }}
                  className="flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-amber-400 to-orange-500 hover:brightness-110 text-slate-950 font-extrabold py-3 text-sm cursor-pointer"
                >
                  <RotateCcw className="w-4 h-4" />
                  <span>{summary.isDraw ? 'Chơi Lại Huề' : 'Đấu Trận Mới'}</span>
                </button>
              </div>
            </div>
          </div>
          <FireworksOverlay />
        </>
      )}
    </div>
  );
};

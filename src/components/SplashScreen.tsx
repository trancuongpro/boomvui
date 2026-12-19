import React, { useEffect, useState } from 'react';
import { Maximize2, Minimize2, Volume2, VolumeX } from 'lucide-react';
import { soundEngine } from '../audio/soundEngine';

interface SplashScreenProps {
  soundEnabled: boolean;
  onToggleSound: () => void;
  isFullscreen: boolean;
  onToggleFullscreen: () => void;
  onComplete: () => void;
}

const TOTAL_MS = 4000;

export const SplashScreen: React.FC<SplashScreenProps> = ({
  soundEnabled,
  onToggleSound,
  isFullscreen,
  onToggleFullscreen,
  onComplete,
}) => {
  const [progress, setProgress] = useState(0);
  const [fadingOut, setFadingOut] = useState(false);

  useEffect(() => {
    const start = performance.now();
    let raf = 0;

    const unlockAndMusic = () => {
      soundEngine.unlock();
      soundEngine.startSplashMusic();
    };

    // Attempt splash music immediately & also on first pointer/key interaction
    unlockAndMusic();
    window.addEventListener('pointerdown', unlockAndMusic, { once: true });
    window.addEventListener('keydown', unlockAndMusic, { once: true });

    const step = (now: number) => {
      const elapsed = now - start;
      const pct = Math.min(100, (elapsed / TOTAL_MS) * 100);
      setProgress(pct);

      if (elapsed >= TOTAL_MS) {
        setFadingOut(true);
        soundEngine.stopMusic();
        window.setTimeout(() => {
          onComplete();
        }, 420);
        return;
      }
      raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);

    return () => {
      cancelAnimationFrame(raf);
      soundEngine.stopMusic();
      window.removeEventListener('pointerdown', unlockAndMusic);
      window.removeEventListener('keydown', unlockAndMusic);
    };
  }, [onComplete]);

  return (
    <div
      className={`fixed inset-0 z-50 flex flex-col items-center justify-center overflow-hidden transition-opacity duration-500 ${
        fadingOut ? 'opacity-0 pointer-events-none' : 'opacity-100'
      }`}
      style={{
        background:
          'radial-gradient(circle at 50% 35%, #38bdf8 0%, #0284c7 42%, #1e3a8a 82%, #0f172a 100%)',
      }}
      onClick={() => {
        soundEngine.unlock();
        soundEngine.startSplashMusic();
      }}
    >
      {/* Cinematic Sunburst Rays */}
      <div
        className="pointer-events-none absolute inset-0 opacity-25"
        style={{
          backgroundImage:
            'repeating-conic-gradient(from 0deg at 50% 45%, rgba(255,255,255,0.28) 0deg 10deg, transparent 10deg 24deg)',
        }}
      />

      {/* Top Controls: Audio & Fullscreen */}
      <div className="absolute top-5 right-5 z-20 flex items-center gap-3">
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onToggleSound();
          }}
          className="flex items-center gap-2 rounded-xl bg-slate-900/65 px-4 py-2.5 text-sm font-semibold text-white border border-white/20 hover:bg-slate-900/85 transition-colors cursor-pointer whitespace-nowrap"
        >
          {soundEnabled ? <Volume2 className="w-4 h-4 text-amber-300" /> : <VolumeX className="w-4 h-4 text-rose-400" />}
          <span>{soundEnabled ? 'Âm Thanh: Bật' : 'Âm Thanh: Tắt'}</span>
        </button>
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onToggleFullscreen();
          }}
          className="flex items-center gap-2 rounded-xl bg-slate-900/65 px-4 py-2.5 text-sm font-semibold text-white border border-white/20 hover:bg-slate-900/85 transition-colors cursor-pointer whitespace-nowrap"
        >
          {isFullscreen ? <Minimize2 className="w-4 h-4 text-sky-300" /> : <Maximize2 className="w-4 h-4 text-sky-300" />}
          <span>{isFullscreen ? 'Cửa Sổ (ESC)' : 'Toàn Màn Hình'}</span>
        </button>
      </div>

      {/* Centered Floating & Wiggling 3D Balloon "Boom Vui" Logo */}
      <div className="relative z-10 flex flex-col items-center text-center px-6">
        <div className="relative inline-flex items-center justify-center mb-6">
          <h1
            aria-label="Boom Vui"
            className="select-none px-2 flex items-end justify-center gap-1.5 sm:gap-2.5"
          >
            {[
              { ch: 'B', bg: 'radial-gradient(circle at 32% 28%, #fda4af 0%, #f43f5e 48%, #9f1239 100%)', knot: '#be123c' },
              { ch: 'o', bg: 'radial-gradient(circle at 32% 28%, #fde047 0%, #f59e0b 50%, #b45309 100%)', knot: '#b45309' },
              { ch: 'o', bg: 'radial-gradient(circle at 32% 28%, #7dd3fc 0%, #0ea5e9 50%, #0369a1 100%)', knot: '#0369a1' },
              { ch: 'm', bg: 'radial-gradient(circle at 32% 28%, #6ee7b7 0%, #10b981 50%, #047857 100%)', knot: '#047857' },
              { ch: ' ', bg: '', knot: '' },
              { ch: 'V', bg: 'radial-gradient(circle at 32% 28%, #f0abfc 0%, #c026d3 50%, #701a75 100%)', knot: '#86198f' },
              { ch: 'u', bg: 'radial-gradient(circle at 32% 28%, #fdba74 0%, #f97316 50%, #c2410c 100%)', knot: '#c2410c' },
              { ch: 'i', bg: 'radial-gradient(circle at 32% 28%, #93c5fd 0%, #3b82f6 50%, #1d4ed8 100%)', knot: '#1d4ed8' },
            ].map((item, idx) =>
              item.ch === ' ' ? (
                <span key={idx} className="w-3 sm:w-6" />
              ) : (
                <span
                  key={idx}
                  className="boom-balloon-wrap"
                  style={{
                    animationDelay: `${idx * 0.18}s`,
                    animationDuration: `${2.5 + (idx % 3) * 0.35}s`,
                  }}
                >
                  <span
                    className="boom-balloon-orb w-11 h-13 sm:w-16 sm:h-20 md:w-20 md:h-24 text-3xl sm:text-5xl md:text-6xl leading-none"
                    style={{ background: item.bg }}
                  >
                    {item.ch}
                  </span>
                  {/* Balloon tied neck */}
                  <span
                    className="w-0 h-0 border-l-[5px] border-r-[5px] border-b-[7px] border-l-transparent border-r-transparent -mt-0.5"
                    style={{ borderBottomColor: item.knot }}
                  />
                  {/* Curly hanging string */}
                  <svg
                    width="14"
                    height="24"
                    viewBox="0 0 14 24"
                    className="opacity-75 -mt-0.5"
                    aria-hidden="true"
                  >
                    <path
                      d="M7 0 Q 2 6, 7 12 T 7 24"
                      fill="none"
                      stroke="rgba(255,255,255,0.75)"
                      strokeWidth="1.6"
                      strokeLinecap="round"
                    />
                  </svg>
                </span>
              )
            )}
          </h1>
        </div>

        <p className="text-lg sm:text-2xl font-bold text-white tracking-wide drop-shadow-[0_2px_6px_rgba(15,23,42,0.75)] mb-10">
          Đấu Boom Vui Vẻ 3D · 4 Chiến Binh
        </p>

        {/* Smooth Loading Bar (no countdown seconds) */}
        <div className="w-72 sm:w-96 md:w-[440px]">
          <div className="flex items-center justify-center text-xs sm:text-sm font-semibold text-sky-100 mb-2">
            <span>Đang tải đấu trường &amp; kho thời trang...</span>
          </div>
          <div className="h-5 w-full rounded-full bg-slate-950/70 p-1 border border-white/25 shadow-inner overflow-hidden">
            <div
              className="h-full rounded-full bg-gradient-to-r from-amber-300 via-orange-400 to-rose-500 shadow-[0_0_14px_rgba(251,191,36,0.8)] transition-[width] duration-75"
              style={{ width: `${progress}%` }}
            />
          </div>
          <p className="mt-3 text-xs text-sky-200/80">
            Nhấn chuột vào màn hình để bật nhạc chào &amp; chế độ toàn màn hình
          </p>
        </div>
      </div>
    </div>
  );
};

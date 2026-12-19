import React, { useEffect, useRef } from 'react';
import { soundEngine } from '../audio/soundEngine';

interface Rocket {
  x: number;
  y: number;
  vx: number;
  vy: number;
  targetY: number;
  color: string;
  secondaryColor: string;
  trail: Array<{ x: number; y: number }>;
}

interface SparkParticle {
  x: number;
  y: number;
  prevX: number;
  prevY: number;
  vx: number;
  vy: number;
  color: string;
  alpha: number;
  decay: number;
  size: number;
  glitter: boolean;
}

const PALETTES: Array<[string, string]> = [
  ['#fbbf24', '#fef08a'],
  ['#f43f5e', '#fda4af'],
  ['#38bdf8', '#bae6fd'],
  ['#34d399', '#a7f3d0'],
  ['#c084fc', '#f5d0fe'],
  ['#fb923c', '#fed7aa'],
];

export const FireworksOverlay: React.FC = () => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const resize = () => {
      canvas.width = window.innerWidth;
      canvas.height = window.innerHeight;
    };
    resize();
    window.addEventListener('resize', resize);

    const rockets: Rocket[] = [];
    const particles: SparkParticle[] = [];

    const launchRocket = () => {
      const startX = canvas.width * (0.12 + Math.random() * 0.76);
      const startY = canvas.height + 12;
      const targetY = canvas.height * (0.12 + Math.random() * 0.34);
      const travelDist = Math.max(220, startY - targetY);
      const gravity = 0.22;
      // Kinematic initial vy so rocket reaches targetY cleanly
      const vy = -Math.sqrt(2 * gravity * travelDist);
      const vx = (Math.random() - 0.5) * 2.4;
      const [c1, c2] = PALETTES[Math.floor(Math.random() * PALETTES.length)];

      rockets.push({
        x: startX,
        y: startY,
        vx,
        vy,
        targetY,
        color: c1,
        secondaryColor: c2,
        trail: [],
      });
      soundEngine.playFireworkLaunch();
    };

    const explodeWide = (r: Rocket) => {
      soundEngine.playFireworkBoom();
      const scaleFactor = Math.max(1, Math.min(1.65, canvas.width / 1000));
      const outerCount = 96;
      const innerCount = 36;

      // Wide outer chrysanthemum ring
      for (let i = 0; i < outerCount; i++) {
        const angle = (i / outerCount) * Math.PI * 2 + (Math.random() - 0.5) * 0.08;
        const speed = (5.2 + Math.random() * 6.8) * scaleFactor;
        particles.push({
          x: r.x,
          y: r.y,
          prevX: r.x,
          prevY: r.y,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed,
          color: i % 3 === 0 ? r.secondaryColor : r.color,
          alpha: 1,
          decay: 0.011 + Math.random() * 0.008,
          size: 2.4 + Math.random() * 2.2,
          glitter: i % 4 === 0,
        });
      }

      // Inner contrasting core ring
      for (let i = 0; i < innerCount; i++) {
        const angle = (i / innerCount) * Math.PI * 2 + Math.random() * 0.15;
        const speed = (2.2 + Math.random() * 3.4) * scaleFactor;
        particles.push({
          x: r.x,
          y: r.y,
          prevX: r.x,
          prevY: r.y,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed,
          color: '#ffffff',
          alpha: 1,
          decay: 0.015 + Math.random() * 0.008,
          size: 2.0 + Math.random() * 1.6,
          glitter: true,
        });
      }
    };

    // Initial celebratory salvo launching upward from the bottom
    launchRocket();
    window.setTimeout(launchRocket, 240);
    window.setTimeout(launchRocket, 520);

    const launchInterval = window.setInterval(() => {
      launchRocket();
      if (Math.random() < 0.45) {
        window.setTimeout(launchRocket, 190);
      }
    }, 900);

    let raf = 0;
    const render = () => {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';

      // Update & draw rising rockets with bright exhaust trails
      for (let i = rockets.length - 1; i >= 0; i--) {
        const r = rockets[i];
        r.trail.push({ x: r.x, y: r.y });
        if (r.trail.length > 14) r.trail.shift();

        r.x += r.vx;
        r.y += r.vy;
        r.vy += 0.22;

        // Glowing rising rocket tail
        for (let t = 0; t < r.trail.length - 1; t++) {
          const p0 = r.trail[t];
          const p1 = r.trail[t + 1];
          const frac = (t + 1) / r.trail.length;
          ctx.strokeStyle = r.color;
          ctx.globalAlpha = frac * 0.85;
          ctx.lineWidth = 2 + frac * 2.5;
          ctx.beginPath();
          ctx.moveTo(p0.x, p0.y);
          ctx.lineTo(p1.x, p1.y);
          ctx.stroke();
        }

        // Rocket head flare
        ctx.globalAlpha = 1;
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(r.x, r.y, 4, 0, Math.PI * 2);
        ctx.fill();

        // Emit tiny exhaust ember
        if (Math.random() < 0.65) {
          particles.push({
            x: r.x,
            y: r.y,
            prevX: r.x,
            prevY: r.y,
            vx: (Math.random() - 0.5) * 1.2,
            vy: 1.4 + Math.random() * 1.6,
            color: '#fef08a',
            alpha: 0.85,
            decay: 0.055,
            size: 1.8,
            glitter: false,
          });
        }

        if (r.vy >= -0.8 || r.y <= r.targetY) {
          rockets.splice(i, 1);
          explodeWide(r);
        }
      }

      // Update & draw wide exploding sparks with streaks
      for (let i = particles.length - 1; i >= 0; i--) {
        const p = particles[i];
        p.prevX = p.x;
        p.prevY = p.y;
        p.x += p.vx;
        p.y += p.vy;
        p.vx *= 0.965;
        p.vy = p.vy * 0.965 + 0.085;
        p.alpha -= p.decay;

        if (p.alpha <= 0) {
          particles.splice(i, 1);
          continue;
        }

        const flicker = p.glitter && Math.random() < 0.35 ? 0.3 : 1;
        ctx.globalAlpha = Math.max(0, p.alpha * flicker);

        // Glowing streak tail
        ctx.strokeStyle = p.color;
        ctx.lineWidth = p.size;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(p.prevX, p.prevY);
        ctx.lineTo(p.x, p.y);
        ctx.stroke();

        // Hot spark tip
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size * 0.55, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.restore();
      raf = requestAnimationFrame(render);
    };
    raf = requestAnimationFrame(render);

    return () => {
      cancelAnimationFrame(raf);
      window.clearInterval(launchInterval);
      window.removeEventListener('resize', resize);
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      className="pointer-events-none fixed inset-0 z-50"
    />
  );
};

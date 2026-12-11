import { useState, type MouseEvent, type ReactNode } from 'react';
import { useReducedMotion } from 'motion/react';
import { cn } from '../lib/cn';

interface TiltCardProps {
  children: ReactNode;
  className?: string;
  maxTiltDeg?: number;
}

export function TiltCard({ children, className, maxTiltDeg = 5 }: TiltCardProps) {
  const prefersReducedMotion = useReducedMotion();
  const [tilt, setTilt] = useState({ rx: 0, ry: 0, hovered: false });

  const handleMouseMove = (event: MouseEvent<HTMLDivElement>) => {
    if (prefersReducedMotion) return;
    const rect = event.currentTarget.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const nx = (event.clientX - rect.left) / rect.width - 0.5;
    const ny = (event.clientY - rect.top) / rect.height - 0.5;
    setTilt({
      rx: -ny * maxTiltDeg * 2,
      ry: nx * maxTiltDeg * 2,
      hovered: true,
    });
  };

  const handleMouseLeave = () => {
    setTilt({ rx: 0, ry: 0, hovered: false });
  };

  return (
    <div
      onMouseMove={handleMouseMove}
      onMouseLeave={handleMouseLeave}
      style={
        prefersReducedMotion
          ? undefined
          : {
              transform: `perspective(900px) rotateX(${tilt.rx.toFixed(2)}deg) rotateY(${tilt.ry.toFixed(2)}deg)`,
              transition: tilt.hovered
                ? 'transform 90ms ease-out, border-color 150ms ease'
                : 'transform 280ms cubic-bezier(0.22, 1, 0.36, 1), border-color 150ms ease',
              transformStyle: 'preserve-3d',
            }
      }
      className={cn(
        'rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1322] will-change-transform',
        tilt.hovered && 'border-blue-300 dark:border-cyan-800/80',
        className
      )}
    >
      {children}
    </div>
  );
}

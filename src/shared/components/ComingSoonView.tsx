import type { ReactNode } from 'react';
import { Badge } from './Badge';

export interface ComingSoonViewProps {
  phase: string;
  title: string;
  description: string;
  plannedItems: string[];
  disclaimer?: string;
  icon?: ReactNode;
}

export function ComingSoonView({
  phase,
  title,
  description,
  plannedItems,
  disclaimer,
  icon,
}: ComingSoonViewProps) {
  return (
    <div className="max-w-3xl space-y-6">
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1322] p-8 space-y-5">
        <div className="flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            {icon && (
              <div className="flex h-10 w-10 items-center justify-center rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#11192B] text-blue-600 dark:text-cyan-400">
                {icon}
              </div>
            )}
            <div>
              <h1 className="text-xl font-semibold text-slate-900 dark:text-white">
                {title}
              </h1>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                VitalSphere 3D · Scheduled module
              </p>
            </div>
          </div>
          <Badge tone="info">Coming soon · {phase}</Badge>
        </div>

        <p className="text-sm leading-relaxed text-slate-600 dark:text-slate-300">
          {description}
        </p>

        <div className="border-t border-slate-200 dark:border-slate-800 pt-5">
          <h2 className="text-xs font-semibold text-slate-700 dark:text-slate-300 mb-3">
            Planned capabilities
          </h2>
          <ul className="grid sm:grid-cols-2 gap-2.5 text-sm text-slate-600 dark:text-slate-400">
            {plannedItems.map((item) => (
              <li
                key={item}
                className="rounded-lg border border-slate-200/80 dark:border-slate-800/80 bg-slate-50/70 dark:bg-[#090E1A] px-3.5 py-2.5"
              >
                {item}
              </li>
            ))}
          </ul>
        </div>

        {disclaimer && (
          <div className="rounded-lg border border-amber-200 dark:border-amber-900/60 bg-amber-50/70 dark:bg-amber-950/30 px-4 py-3 text-xs text-amber-900 dark:text-amber-200">
            {disclaimer}
          </div>
        )}
      </div>
    </div>
  );
}

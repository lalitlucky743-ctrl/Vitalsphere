import { cn } from '../lib/cn';

export interface TabItem<T extends string = string> {
  id: T;
  label: string;
  disabled?: boolean;
  note?: string;
}

export interface TabsProps<T extends string = string> {
  tabs: TabItem<T>[];
  activeTab: T;
  onChange: (id: T) => void;
  className?: string;
}

export function Tabs<T extends string = string>({
  tabs,
  activeTab,
  onChange,
  className,
}: TabsProps<T>) {
  return (
    <div
      role="tablist"
      className={cn(
        'flex items-center gap-1 overflow-x-auto border-b border-slate-200 dark:border-slate-800',
        className
      )}
    >
      {tabs.map((tab) => {
        const isActive = tab.id === activeTab;
        return (
          <button
            key={tab.id}
            type="button"
            role="tab"
            aria-selected={isActive}
            disabled={tab.disabled}
            onClick={() => onChange(tab.id)}
            className={cn(
              'px-3.5 py-2.5 text-sm font-medium whitespace-nowrap shrink-0 border-b-2 transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed',
              isActive
                ? 'border-blue-600 text-blue-600 dark:border-cyan-400 dark:text-cyan-300'
                : 'border-transparent text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
            )}
          >
            <span>{tab.label}</span>
            {tab.note && (
              <span className="ml-2 text-xs text-slate-400 dark:text-slate-500">
                {tab.note}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}

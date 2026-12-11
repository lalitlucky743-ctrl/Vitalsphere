import { CheckCircle2, Info, AlertTriangle, XCircle, X } from 'lucide-react';
import { useUiStore, type ToastItem } from '../stores/uiStore';
import { cn } from '../lib/cn';

const variantIcon: Record<ToastItem['variant'], typeof Info> = {
  info: Info,
  success: CheckCircle2,
  warning: AlertTriangle,
  error: XCircle,
};

const variantBorder: Record<ToastItem['variant'], string> = {
  info: 'border-slate-200 dark:border-slate-700',
  success: 'border-emerald-300 dark:border-emerald-800/80',
  warning: 'border-amber-300 dark:border-amber-800/80',
  error: 'border-rose-300 dark:border-rose-800/80',
};

const variantIconColor: Record<ToastItem['variant'], string> = {
  info: 'text-cyan-600 dark:text-cyan-400',
  success: 'text-emerald-600 dark:text-emerald-400',
  warning: 'text-amber-600 dark:text-amber-400',
  error: 'text-rose-600 dark:text-rose-400',
};

export function ToastViewport() {
  const toasts = useUiStore((s) => s.toasts);
  const removeToast = useUiStore((s) => s.removeToast);

  if (toasts.length === 0) return null;

  return (
    <div
      aria-live="polite"
      className="fixed bottom-4 right-4 z-[60] flex flex-col gap-2.5 w-full max-w-sm pointer-events-none px-4 sm:px-0"
    >
      {toasts.map((toast) => {
        const Icon = variantIcon[toast.variant];
        return (
          <div
            key={toast.id}
            className={cn(
              'pointer-events-auto flex items-start gap-3 rounded-xl border p-4 shadow-lg bg-white dark:bg-[#0D1322]',
              variantBorder[toast.variant]
            )}
          >
            <Icon
              className={cn('h-4 w-4 mt-0.5 shrink-0', variantIconColor[toast.variant])}
              aria-hidden="true"
            />
            <div className="flex-1 min-w-0">
              <p className="text-sm font-medium text-slate-900 dark:text-slate-100">
                {toast.title}
              </p>
              {toast.description && (
                <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                  {toast.description}
                </p>
              )}
              {toast.actionLabel && toast.onAction && (
                <button
                  type="button"
                  onClick={() => {
                    void toast.onAction?.();
                    removeToast(toast.id);
                  }}
                  className="mt-2 text-xs font-semibold text-blue-600 dark:text-cyan-400 hover:underline cursor-pointer"
                >
                  {toast.actionLabel}
                </button>
              )}
            </div>
            <button
              type="button"
              onClick={() => removeToast(toast.id)}
              aria-label="Dismiss notification"
              className="p-1 rounded-md text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        );
      })}
    </div>
  );
}

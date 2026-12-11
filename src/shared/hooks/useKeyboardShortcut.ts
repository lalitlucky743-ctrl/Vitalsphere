import { useEffect } from 'react';

export function useKeyboardShortcut(
  key: string,
  callback: () => void,
  options: { metaOrCtrl?: boolean } = {}
): void {
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      const keyMatch = event.key.toLowerCase() === key.toLowerCase();
      if (!keyMatch) return;
      if (options.metaOrCtrl && !(event.metaKey || event.ctrlKey)) return;
      event.preventDefault();
      callback();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [key, callback, options.metaOrCtrl]);
}

import { useEffect, useRef } from 'react';

interface UseHardwareScannerOptions {
  enabled: boolean;
  timeoutMs: number;
  onScan: (code: string) => void;
}

/**
 * Listens globally for rapid keystroke bursts ending in Enter,
 * which is how USB/Bluetooth HID barcode scanners transmit codes.
 */
export function useHardwareScanner({
  enabled,
  timeoutMs,
  onScan,
}: UseHardwareScannerOptions) {
  const bufferRef = useRef('');
  const lastTimeRef = useRef(0);
  const onScanRef = useRef(onScan);
  onScanRef.current = onScan;

  useEffect(() => {
    if (!enabled) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isEditable =
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable);

      // Ignore if typing inside normal text fields (search bar handles its own Enter)
      if (isEditable) return;

      const now = performance.now();
      const delta = now - lastTimeRef.current;

      if (delta > Math.max(40, timeoutMs)) {
        bufferRef.current = '';
      }
      lastTimeRef.current = now;

      if (e.key === 'Enter') {
        const code = bufferRef.current.trim();
        bufferRef.current = '';
        if (code.length >= 4) {
          e.preventDefault();
          onScanRef.current(code);
        }
        return;
      }

      if (e.key.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey) {
        bufferRef.current += e.key;
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [enabled, timeoutMs]);
}

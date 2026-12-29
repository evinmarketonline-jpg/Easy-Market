import { useEffect, useId, useRef, useState } from 'react';
import { Html5Qrcode } from 'html5-qrcode';
import { Camera, CameraOff, RefreshCw, ScanBarcode, X } from 'lucide-react';
import type { ScannerConfig } from '../types';

interface BarcodeScannerModalProps {
  config: ScannerConfig;
  title?: string;
  onDetected: (code: string) => void;
  onClose: () => void;
}

export function BarcodeScannerModal({
  config,
  title = 'Escanear código de barras',
  onDetected,
  onClose,
}: BarcodeScannerModalProps) {
  const reactId = useId().replace(/:/g, '');
  const containerId = `qr-reader-${reactId}`;
  const scannerRef = useRef<Html5Qrcode | null>(null);
  const lastCodeRef = useRef<{ code: string; time: number }>({ code: '', time: 0 });
  const onDetectedRef = useRef(onDetected);
  onDetectedRef.current = onDetected;

  const [facingMode, setFacingMode] = useState<'environment' | 'user'>(config.preferredCamera);
  const [status, setStatus] = useState<'starting' | 'active' | 'error'>('starting');
  const [errorMsg, setErrorMsg] = useState('');
  const [manualCode, setManualCode] = useState('');
  const [lastScanned, setLastScanned] = useState('');

  useEffect(() => {
    let mounted = true;
    const scanner = new Html5Qrcode(containerId, false);
    scannerRef.current = scanner;

    const startScanner = async () => {
      try {
        setStatus('starting');
        setErrorMsg('');
        await scanner.start(
          { facingMode },
          {
            fps: 10,
            qrbox: { width: 260, height: 150 },
            aspectRatio: 1.5,
          },
          (decodedText) => {
            if (!mounted) return;
            const now = Date.now();
            if (
              decodedText === lastCodeRef.current.code &&
              now - lastCodeRef.current.time < 1500
            ) {
              return;
            }
            lastCodeRef.current = { code: decodedText, time: now };
            setLastScanned(decodedText);
            onDetectedRef.current(decodedText);
            if (!config.continuousScan) {
              onClose();
            }
          },
          () => {
            // Frame scan miss ignored intentionally
          }
        );
        if (mounted) setStatus('active');
      } catch (err) {
        if (!mounted) return;
        setStatus('error');
        const msg = err instanceof Error ? err.message : '';
        if (msg.toLowerCase().includes('permission') || msg.toLowerCase().includes('notallowed')) {
          setErrorMsg('Permiso de cámara denegado. Actívalo en tu navegador o ingresa el código manualmente.');
        } else {
          setErrorMsg('No se detectó una cámara disponible. Puedes usar una pistola lectora USB/Bluetooth o escribir el código abajo.');
        }
      }
    };

    startScanner();

    return () => {
      mounted = false;
      const instance = scannerRef.current;
      if (instance && instance.isScanning) {
        instance.stop().catch(() => undefined).finally(() => {
          try {
            instance.clear();
          } catch {
            // ignore
          }
        });
      }
    };
  }, [containerId, facingMode, config.continuousScan, onClose]);

  const handleManualSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = manualCode.trim();
    if (!trimmed) return;
    onDetected(trimmed);
    setManualCode('');
    if (!config.continuousScan) {
      onClose();
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/60 backdrop-blur-sm sm:items-center sm:p-4">
      <div className="animate-modal-in w-full max-w-md rounded-t-3xl bg-white p-5 shadow-2xl dark:bg-slate-900 sm:rounded-2xl border border-emerald-200/90 dark:border-slate-800">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600 dark:bg-indigo-950/60 dark:text-indigo-300">
              <ScanBarcode className="h-5 w-5" />
            </div>
            <div>
              <h3 className="text-base font-bold text-slate-900 dark:text-white">{title}</h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {config.continuousScan ? 'Modo continuo activo' : 'Apunta al código de barras o QR'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar escáner"
            className="flex h-11 w-11 items-center justify-center rounded-xl text-slate-500 hover:bg-emerald-50 dark:hover:bg-slate-800"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Camera Viewport */}
        <div className="relative mt-4 overflow-hidden rounded-2xl bg-slate-950">
          <div id={containerId} className="min-h-[240px] w-full [&_video]:object-cover" />

          {status === 'starting' && (
            <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-slate-950/85 text-white">
              <Camera className="h-7 w-7 opacity-80" />
              <p className="text-sm font-medium">Iniciando cámara...</p>
            </div>
          )}

          {status === 'error' && (
            <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-slate-900 p-6 text-center text-white">
              <CameraOff className="h-9 w-9 text-amber-400" />
              <p className="text-sm leading-relaxed text-slate-200">{errorMsg}</p>
            </div>
          )}

          {status === 'active' && (
            <button
              type="button"
              onClick={() => setFacingMode((m) => (m === 'environment' ? 'user' : 'environment'))}
              className="absolute bottom-3 right-3 inline-flex min-h-[40px] items-center gap-1.5 rounded-lg bg-slate-900/75 px-3 text-xs font-semibold text-white backdrop-blur-sm hover:bg-slate-900"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              Cambiar cámara
            </button>
          )}
        </div>

        {lastScanned && (
          <div className="mt-3 rounded-xl bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-300 font-mono">
            Último código: {lastScanned}
          </div>
        )}

        {/* Manual entry / HID scanner input */}
        <form onSubmit={handleManualSubmit} className="mt-4 flex gap-2 pb-safe">
          <input
            type="text"
            value={manualCode}
            onChange={(e) => setManualCode(e.target.value)}
            placeholder="Escribir código o usar pistola..."
            autoComplete="off"
            className="min-h-[44px] flex-1 rounded-xl border border-emerald-200/90 bg-orange-50 px-3.5 font-mono text-sm text-slate-900 outline-none transition focus:border-indigo-500 focus:bg-white dark:border-slate-700 dark:bg-slate-800 dark:text-white dark:focus:bg-slate-900"
          />
          <button
            type="submit"
            className="min-h-[44px] rounded-xl bg-indigo-600 px-4 text-sm font-semibold text-white transition hover:bg-indigo-700 whitespace-nowrap shrink-0"
          >
            Buscar
          </button>
        </form>
      </div>
    </div>
  );
}

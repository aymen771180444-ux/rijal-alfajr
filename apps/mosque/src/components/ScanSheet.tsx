import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Camera, CameraOff } from 'lucide-react';
import { Button, Sheet } from '@rijal/ui';

/** Camera scanner for pocket cards. Results go to `onScan`, the same handler as window.__rijalScan. */
export function ScanSheet({
  onScan,
  onClose,
}: {
  onScan: (text: string) => void;
  onClose: () => void;
}) {
  const { t } = useTranslation();
  const video = useRef<HTMLVideoElement>(null);
  const [state, setState] = useState<'starting' | 'running' | 'nocamera'>('starting');
  /** Bumped by "Try again" (D-7): restarts the camera after the imam allowed it in the settings. */
  const [attempt, setAttempt] = useState(0);
  const onScanRef = useRef(onScan);
  onScanRef.current = onScan;

  useEffect(() => {
    let scanner: { start(): Promise<void>; destroy(): void } | null = null;
    let dead = false;
    let last = { text: '', at: 0 };
    void (async () => {
      try {
        const { default: QrScanner } = await import('qr-scanner');
        if (dead || !video.current) return;
        if (!(await QrScanner.hasCamera())) throw new Error('no_camera');
        const s = new QrScanner(
          video.current,
          (result) => {
            const now = Date.now();
            // The camera reports the same card many times a second: ignore repeats for 3 s.
            if (result.data === last.text && now - last.at < 3000) return;
            last = { text: result.data, at: now };
            onScanRef.current(result.data);
          },
          {
            returnDetailedScanResult: true,
            preferredCamera: 'environment',
            highlightScanRegion: true,
          },
        );
        scanner = s;
        await s.start();
        if (!dead) setState('running');
      } catch {
        if (!dead) setState('nocamera');
      }
    })();
    return () => {
      dead = true;
      scanner?.destroy();
    };
  }, [attempt]);

  return (
    <Sheet
      title={t('mosque.scan.title')}
      onClose={onClose}
      size="large"
      closeLabel={t('mosque.close')}
      testId="scan-sheet"
    >
      <div className="sheet-stack">
        <div className="scan-box">
          <video ref={video} muted playsInline />
          {state !== 'running' && (
            <span className="scan-idle" aria-hidden="true">
              {state === 'nocamera' ? (
                <CameraOff size={44} strokeWidth={1.75} />
              ) : (
                <Camera size={44} strokeWidth={1.75} />
              )}
            </span>
          )}
        </div>
        <p className="t-callout t-secondary center-text" data-testid="scan-status">
          {state === 'starting' && t('mosque.scan.starting')}
          {state === 'running' && t('mosque.scan.hint')}
          {state === 'nocamera' && t('mosque.scan.noCamera')}
        </p>
        {state === 'nocamera' && (
          <div data-testid="camera-help">
            <p className="t-subhead">
              <strong>{t('mosque.scan.iphoneTitle')}</strong> {t('mosque.scan.iphoneSteps')}
            </p>
            <p className="t-subhead">
              <strong>{t('mosque.scan.androidTitle')}</strong> {t('mosque.scan.androidSteps')}
            </p>
            <Button
              testId="camera-retry"
              onClick={() => {
                setState('starting');
                setAttempt((n) => n + 1);
              }}
            >
              {t('mosque.scan.retry')}
            </Button>
          </div>
        )}
      </div>
    </Sheet>
  );
}

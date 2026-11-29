import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Sheet } from './ui';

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
  }, []);

  return (
    <Sheet title={t('mosque.scan.title')} onClose={onClose} testId="scan-sheet">
      <div className="scan-box">
        <video ref={video} muted playsInline />
      </div>
      <p className="muted center-text">
        {state === 'starting' && t('mosque.scan.starting')}
        {state === 'running' && t('mosque.scan.hint')}
        {state === 'nocamera' && t('mosque.scan.noCamera')}
      </p>
    </Sheet>
  );
}

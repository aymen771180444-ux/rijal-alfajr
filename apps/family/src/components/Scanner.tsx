import { useEffect, useRef } from 'react';
import QrScanner from 'qr-scanner';

interface Props {
  onText: (text: string) => void;
  onProblem: () => void;
}

/** The only place that touches the camera. Decoded text goes to `onText`, like the test hook. */
export function Scanner({ onText, onProblem }: Props) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const textRef = useRef(onText);
  const problemRef = useRef(onProblem);
  textRef.current = onText;
  problemRef.current = onProblem;

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;
    let cancelled = false;
    let last = { text: '', at: 0 };
    const scanner = new QrScanner(
      video,
      (result) => {
        const now = Date.now();
        if (result.data === last.text && now - last.at < 2000) return;
        last = { text: result.data, at: now };
        textRef.current(result.data);
      },
      {
        returnDetailedScanResult: true,
        preferredCamera: 'environment',
        highlightScanRegion: true,
        maxScansPerSecond: 5,
      },
    );
    scanner.start().catch(() => {
      if (!cancelled) problemRef.current();
    });
    return () => {
      cancelled = true;
      scanner.destroy();
    };
  }, []);

  return <video ref={videoRef} className="scanner-video" muted playsInline data-testid="camera" />;
}

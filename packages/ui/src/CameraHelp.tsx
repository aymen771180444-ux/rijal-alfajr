import { useState } from 'react';
import { Camera } from 'lucide-react';
import { isIOSDevice } from './Install';

export type CameraAsk = 'granted' | 'denied' | 'unavailable';

/**
 * C-15: asks the browser for the camera again (rear camera). When the permission is still "prompt",
 * the browser shows its question again. When the site is *blocked*, browsers never ask again from
 * code: we get 'denied' and the user follows the settings steps. Never clears site data (that would
 * delete the anonymous account).
 */
export async function askCameraAgain(): Promise<CameraAsk> {
  const md = navigator.mediaDevices;
  if (!md?.getUserMedia) return 'unavailable';
  try {
    const stream = await md.getUserMedia({ video: { facingMode: { ideal: 'environment' } } });
    stream.getTracks().forEach((t) => t.stop());
    return 'granted';
  } catch (e) {
    const name = (e as { name?: string } | null)?.name;
    return name === 'NotFoundError' || name === 'OverconstrainedError' ? 'unavailable' : 'denied';
  }
}

export interface CameraHelpLabels {
  allow: string;
  asking: string;
  stillBlocked: string;
  noCamera: string;
  iphoneTitle: string;
  iphoneSteps: string;
  androidTitle: string;
  androidSteps: string;
}

/**
 * Camera-blocked help: an "Allow camera again" button plus short steps for iPhone (Safari) and
 * Android (Chrome), the phone's own system shown first. `onGranted` restarts the scanner.
 */
export function CameraHelp({
  labels,
  onGranted,
}: {
  labels: CameraHelpLabels;
  onGranted: () => void;
}) {
  const [state, setState] = useState<'idle' | 'asking' | CameraAsk>('idle');
  const ios = isIOSDevice();
  const steps = [
    { key: 'iphone', title: labels.iphoneTitle, body: labels.iphoneSteps },
    { key: 'android', title: labels.androidTitle, body: labels.androidSteps },
  ];
  if (!ios) steps.reverse();
  return (
    <div className="ui-camera-help" data-testid="camera-help">
      <button
        type="button"
        className="ui-btn ui-btn-filled ui-btn-block"
        data-testid="camera-retry"
        disabled={state === 'asking'}
        onClick={() => {
          setState('asking');
          void askCameraAgain().then((r) => {
            setState(r);
            if (r === 'granted') onGranted();
          });
        }}
      >
        <Camera size={20} strokeWidth={2} aria-hidden="true" />
        <span>{state === 'asking' ? labels.asking : labels.allow}</span>
      </button>
      {(state === 'denied' || state === 'unavailable') && (
        <p className="ui-camera-note t-subhead" role="status" data-testid="camera-still-blocked">
          {state === 'denied' ? labels.stillBlocked : labels.noCamera}
        </p>
      )}
      <section className="ui-group">
        <div className="ui-group-body">
          {steps.map((s) => (
            <div key={s.key} className="ui-row ui-row-stack" data-testid={`camera-steps-${s.key}`}>
              <strong className="t-headline">{s.title}</strong>
              <p className="t-subhead t-secondary">{s.body}</p>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}

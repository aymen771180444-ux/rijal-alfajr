import { lazy, Suspense, useCallback, useEffect, useRef, useState } from 'react';
import { isDemoQR } from '@rijal/core';
import { markTourSeen, tourSeen } from '@rijal/ui';
import { useTranslation } from './lib/useTranslation';
import { db, deleteAllLocalData, type ChildRow } from './lib/db';
import { nowMs } from './lib/clock';
import { preloadLazyChunks } from './lib/preload';
import { childView, type ChildView } from './lib/stats';
import { commitScan, prepareScan, type ReadyScan } from './lib/scan';
import { ensureUserId, pushUnsyncedChildren, signOutLocal } from './lib/supabase';
import type { NewChild } from './components/Onboarding';
import { StorageBlockedScreen, SyncBlockedScreen } from './components/SyncScreens';
import { UpdatePrompt } from './components/UpdatePrompt';
import { getSyncSnapshot, startSync, syncNow, undoPendingScan } from './sync/engine';
import { useSync } from './sync/useSync';
import { FAMILY_TOUR_KEY, HelpScreen, familyTourSteps } from './components/Help';
import {
  AlreadyScreen,
  CardScreen,
  DoneScreen,
  GuardianScreen,
  HomeScreen,
  OutsideScreen,
  ScanScreen,
  WhoScreen,
  type DoneItem,
} from './components/Screens';

// The onboarding wizard (country list, flags, art) loads only when it is shown.
const Onboarding = lazy(() =>
  import('./components/Onboarding').then((m) => ({ default: m.Onboarding })),
);

declare global {
  interface Window {
    /** Test hook: feeds the same handler as the camera. Safe: the server verifies every scan. */
    __rijalScan?: (text: string) => void;
  }
}

type Screen =
  | { name: 'loading' }
  | { name: 'storage' }
  | { name: 'home' }
  | { name: 'add'; first: boolean; n: number }
  | { name: 'guardian' }
  | { name: 'help' }
  | { name: 'card'; childId: string }
  | { name: 'scan'; notice: 'invalid' | 'card' | null }
  | { name: 'who'; scan: ReadyScan }
  | { name: 'outside' }
  | { name: 'blocked' }
  | { name: 'done'; items: DoneItem[]; already: ChildRow[]; clockChecked: boolean; demo?: boolean }
  | { name: 'already'; names: string[] };

export function App() {
  const [screen, setScreen] = useState<Screen>({ name: 'loading' });
  const [kids, setKids] = useState<ChildRow[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [view, setView] = useState<ChildView | null>(null);
  const { t } = useTranslation();
  // C-15: the first-use tour shows once per device (flag in local storage), replayable from Help.
  const [touring, setTouring] = useState(() => !tourSeen(FAMILY_TOUR_KEY));

  const kidsRef = useRef<ChildRow[]>([]);
  kidsRef.current = kids;
  const busy = useRef(false);
  const sync = useSync();

  const reload = useCallback(async () => {
    const rows = (await db.children.toArray()).sort((a, b) =>
      a.firstName.localeCompare(b.firstName),
    );
    setKids(rows);
    return rows;
  }, []);

  // Start-up: load children; then sync (clock offset, mosques, unsynced children, pending scans)
  // now, on every `online` event and every few minutes while the app is open (sync/engine.ts).
  // D-5: when IndexedDB is unavailable (private mode, blocked site data) show a clear message, not a blank screen.
  useEffect(() => {
    void (async () => {
      try {
        const rows = await reload();
        setScreen(
          rows.length === 0 ? { name: 'add', first: true, n: Date.now() } : { name: 'home' },
        );
      } catch {
        setScreen({ name: 'storage' });
      }
    })();
    preloadLazyChunks();
    return startSync();
  }, [reload]);

  const selected = kids.find((k) => k.id === selectedId) ?? kids[0] ?? null;

  // Streak view of the selected child, refreshed whenever we land on the home screen.
  const onHome = screen.name === 'home';
  useEffect(() => {
    if (!selected || !onHome) return;
    let live = true;
    void childView(selected, nowMs()).then((v) => {
      if (live) setView(v);
    });
    return () => {
      live = false;
    };
  }, [selected, onHome, sync.version]);

  const finishScan = useCallback(
    async (scan: ReadyScan, chosen: ChildRow[]) => {
      const { added, already, rowIds } = await commitScan(scan, chosen);
      const rows = await reload();
      if (added.length === 0) {
        setScreen({ name: 'already', names: already.map((c) => c.firstName) });
        return;
      }
      const items: DoneItem[] = [];
      for (const c of added) {
        const fresh = rows.find((r) => r.id === c.id) ?? c;
        const v = await childView(fresh, nowMs());
        items.push({ child: fresh, current: v.streak.current, rowId: rowIds[c.id] ?? null });
      }
      setSelectedId(added[0]!.id);
      // D-3: the new rows are sent when the child leaves this screen, so a wrong tick can be undone here.
      setScreen({ name: 'done', items, already, clockChecked: scan.clockChecked });
    },
    [reload],
  );

  // The one handler for every decoded QR text (camera and test hook).
  const handleText = useCallback(
    async (text: string) => {
      if (busy.current || kidsRef.current.length === 0) return;
      // 7-day rule: no new scans until the phone has synced again.
      if (getSyncSnapshot().stale) {
        setScreen({ name: 'blocked' });
        return;
      }
      // C-15 demo code (mosque app demo mode): show the result screen, save nothing, send nothing.
      if (isDemoQR(text)) {
        const items: DoneItem[] = [];
        for (const c of kidsRef.current) {
          const v = await childView(c, nowMs());
          items.push({ child: c, current: v.streak.current + 1, rowId: null });
        }
        setScreen({ name: 'done', items, already: [], clockChecked: true, demo: true });
        return;
      }
      busy.current = true;
      try {
        const prep = await prepareScan(text);
        if (prep.kind === 'invalid' || prep.kind === 'card') {
          setScreen({ name: 'scan', notice: prep.kind });
        } else if (prep.kind === 'outside') {
          setScreen({ name: 'outside' });
        } else if (kidsRef.current.length === 1) {
          await finishScan(prep, kidsRef.current);
        } else {
          setScreen({ name: 'who', scan: prep });
        }
      } finally {
        busy.current = false;
      }
    },
    [finishScan],
  );

  useEffect(() => {
    window.__rijalScan = (text: string) => void handleText(text);
    return () => {
      delete window.__rijalScan;
    };
  }, [handleText]);

  async function addChild(c: NewChild) {
    const row: ChildRow = {
      id: crypto.randomUUID(),
      ...c,
      primaryMosqueId: null,
      guardianId: '', // filled once the anonymous session exists (see pushUnsyncedChildren)
      synced: false,
    };
    await db.children.add(row);
    await reload();
    setSelectedId(row.id);
    void ensureUserId().then(() => pushUnsyncedChildren());
  }

  async function wipe() {
    await deleteAllLocalData();
    await signOutLocal();
    setKids([]);
    setSelectedId(null);
    setView(null);
    setScreen({ name: 'add', first: true, n: Date.now() });
  }

  /** Leaving the done screen sends the new pending rows (D-3 keeps them undoable until then). */
  function leaveDone() {
    const demo = screen.name === 'done' && screen.demo;
    setScreen({ name: 'home' });
    if (!demo) void syncNow(true);
  }

  /** D-3: undo one child's pending scan of today. Returns false when it can no longer be undone. */
  async function undo(rowId: string): Promise<boolean> {
    const ok = await undoPendingScan(rowId).catch(() => false);
    await reload();
    if (ok && screen.name === 'done') {
      const items = screen.items.filter((i) => i.rowId !== rowId);
      if (items.length === 0) leaveDone();
      else setScreen({ ...screen, items });
    }
    return ok;
  }

  async function retrySync() {
    await syncNow(true);
    if (!getSyncSnapshot().stale) setScreen({ name: 'home' });
  }

  return (
    <>
      {renderScreen()}
      <UpdatePrompt />
    </>
  );

  function renderScreen() {
    switch (screen.name) {
      case 'loading':
        return <main className="screen" />;
      case 'storage':
        return <StorageBlockedScreen onRetry={() => window.location.reload()} />;
      case 'add':
        return (
          <Suspense fallback={<main className="screen" />}>
            <Onboarding
              key={screen.n}
              withLanguage={screen.first}
              existing={kids}
              onSave={addChild}
              onCancel={() => setScreen({ name: 'guardian' })}
              onFinish={() => setScreen({ name: 'home' })}
            />
          </Suspense>
        );
      case 'blocked':
        return (
          <SyncBlockedScreen
            lastSyncAt={sync.lastSyncAt}
            busy={sync.syncing}
            onRetry={() => void retrySync()}
            onBack={() => setScreen({ name: 'home' })}
          />
        );
      case 'guardian':
        return (
          <GuardianScreen
            children={kids}
            onAdd={() => setScreen({ name: 'add', first: false, n: Date.now() })}
            onCard={(id) => setScreen({ name: 'card', childId: id })}
            onDelete={() => void wipe()}
            onBack={() => setScreen({ name: 'home' })}
          />
        );
      case 'help':
        return (
          <HelpScreen
            onBack={() => setScreen({ name: 'home' })}
            onReplayTour={() => {
              setTouring(true);
              setScreen({ name: 'home' });
            }}
          />
        );
      case 'card': {
        const child = kids.find((k) => k.id === screen.childId);
        if (!child) return null;
        return <CardScreen child={child} onBack={() => setScreen({ name: 'guardian' })} />;
      }
      case 'scan':
        return (
          <ScanScreen
            notice={screen.notice}
            onText={(t) => void handleText(t)}
            onBack={() => setScreen({ name: 'home' })}
          />
        );
      case 'who':
        return (
          <WhoScreen
            children={kids}
            onConfirm={(chosen) => void finishScan(screen.scan, chosen)}
            onBack={() => setScreen({ name: 'home' })}
          />
        );
      case 'outside':
        return <OutsideScreen onBack={() => setScreen({ name: 'home' })} />;
      case 'done':
        return (
          <DoneScreen
            items={screen.items}
            already={screen.already}
            clockChecked={screen.clockChecked}
            demo={screen.demo}
            onUndo={undo}
            onHome={leaveDone}
          />
        );
      case 'already':
        return <AlreadyScreen names={screen.names} onHome={() => setScreen({ name: 'home' })} />;
      case 'home':
        if (!selected) return null;
        return (
          <HomeScreen
            children={kids}
            selected={selected}
            view={view}
            stale={sync.stale}
            onSelect={setSelectedId}
            onScan={() =>
              setScreen(sync.stale ? { name: 'blocked' } : { name: 'scan', notice: null })
            }
            onGuardian={() => setScreen({ name: 'guardian' })}
            onHelp={() => setScreen({ name: 'help' })}
            tour={touring ? familyTourSteps(t) : null}
            onTourEnd={() => {
              markTourSeen(FAMILY_TOUR_KEY);
              setTouring(false);
            }}
            onUndo={(rowId) => void undo(rowId)}
          />
        );
    }
  }
}

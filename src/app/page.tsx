'use client';

import React, { useEffect, useState } from 'react';
import Header from '@/components/Header';
import Sidebar from '@/components/Sidebar';
import Canvas from '@/components/Canvas';
import Inspector from '@/components/Inspector';
import ExecutivePanel from '@/components/ExecutivePanel';
import { useBPMStore } from '@/store/bpmStore';
import { PROCESS_PRESETS } from '@/data/presets';

export default function Home() {
  const [hydrated, setHydrated] = useState(false);

  // Rehydrate the persisted BPMN XML from localStorage AFTER mount, so the server
  // render and the first client render are identical (no hydration mismatch).
  useEffect(() => {
    const unsub = useBPMStore.persist.onFinishHydration(() => {
      if (!useBPMStore.getState().bpmnXml) {
        useBPMStore.getState().setBpmnXml(PROCESS_PRESETS[0].bpmnXml);
      }
      setHydrated(true);
    });
    void useBPMStore.persist.rehydrate();
    return unsub;
  }, []);

  return (
    <div className="flex flex-col h-screen bg-slate-50 dark:bg-zinc-950 overflow-hidden">
      <Header />
      <div className="flex flex-1 min-h-0 overflow-hidden">
        <Sidebar />
        <main className="flex-1 min-w-0 flex flex-col relative overflow-hidden">
          {hydrated ? (
            <Canvas />
          ) : (
            <div className="h-[calc(100vh-3.5rem)] w-full flex items-center justify-center text-sm text-slate-400">
              BPMN 2.0 Modeler wird geladen …
            </div>
          )}
          <ExecutivePanel />
        </main>
        <Inspector />
      </div>
    </div>
  );
}

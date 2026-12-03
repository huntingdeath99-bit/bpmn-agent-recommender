'use client';

import React from 'react';
import type { BuildingBlock, NodeCategory } from '@/types/bpm';
import { CATEGORY_LABELS, CATEGORY_COLORS } from '@/types/bpm';
import { BUILDING_BLOCKS } from '@/data/buildingBlocks';
import { useBPMStore } from '@/store/bpmStore';
import {
  Inbox,
  Clock,
  UserCheck,
  MessageSquare,
  GitBranch,
  GitFork,
  ShieldCheck,
  Server,
  Plus,
  type LucideIcon,
} from 'lucide-react';

const ICON_MAP: Record<string, LucideIcon> = {
  Inbox,
  Clock,
  UserCheck,
  MessageSquare,
  GitBranch,
  GitFork,
  ShieldCheck,
  Server,
};

const categories: NodeCategory[] = ['trigger', 'manual_task', 'logic_gate', 'system_sink'];

export default function Sidebar() {
  const addBuildingBlock = useBPMStore((s) => s.addBuildingBlock);

  const handleDragStart = (e: React.DragEvent, block: BuildingBlock) => {
    // Delegate directly to bpmn-js `create.start` when dragging onto the BPMN canvas
    const bridge = useBPMStore.getState().modelerBridge;
    if (bridge) {
      e.preventDefault();
      bridge.startDragBlock(e.nativeEvent, block);
    }
  };

  return (
    <aside className="w-64 flex-shrink-0 bg-white dark:bg-zinc-900 border-r border-slate-200 dark:border-zinc-800 overflow-y-auto">
      <div className="p-3 border-b border-slate-100 dark:border-zinc-800">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">
            BPMN 2.0 Bausteine
          </h2>
          <span className="px-1.5 py-0.5 text-[9px] font-bold rounded bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300">
            OMG Standard
          </span>
        </div>
        <p className="text-[10px] text-slate-500 dark:text-slate-400 mt-1 leading-relaxed">
          Klicken oder ziehen, um vorkonfigurierte BPMN 2.0 Elemente einzufügen — oder direkt die BPMN-Werkzeugleiste auf dem Canvas nutzen.
        </p>
      </div>

      <div className="py-2">
        {categories.map((cat) => {
          const blocks = BUILDING_BLOCKS.filter((b) => b.category === cat);
          const color = CATEGORY_COLORS[cat];
          return (
            <div key={cat} className="mb-3 px-3">
              <div
                className="flex items-center gap-1.5 mb-1.5 px-2 py-1 rounded text-[11px] font-bold text-white"
                style={{ backgroundColor: color }}
              >
                {CATEGORY_LABELS[cat]}
              </div>
              <div className="space-y-1">
                {blocks.map((block) => {
                  const Icon = ICON_MAP[block.icon] || Inbox;
                  return (
                    <button
                      key={block.id}
                      onClick={() => addBuildingBlock(block)}
                      draggable
                      onDragStart={(e) => handleDragStart(e, block)}
                      className="w-full flex items-center gap-2 px-2 py-1.5 rounded-lg text-left text-[11px]
                        bg-slate-50 dark:bg-zinc-800 hover:bg-slate-100 dark:hover:bg-zinc-700
                        text-slate-700 dark:text-slate-300 transition-colors cursor-pointer
                        border border-transparent hover:border-slate-200 dark:hover:border-zinc-600 group"
                      title={`${block.label} (${block.bpmnNotationLabel}) hinzufügen`}
                    >
                      <Icon size={13} style={{ color }} className="flex-shrink-0" />
                      <div className="min-w-0 flex-1">
                        <div className="truncate font-medium">{block.label}</div>
                        <div className="text-[9px] text-slate-400 dark:text-zinc-500 truncate">
                          {block.bpmnNotationLabel}
                        </div>
                      </div>
                      <Plus
                        size={12}
                        className="text-slate-300 dark:text-zinc-600 group-hover:text-slate-600 dark:group-hover:text-slate-200 flex-shrink-0"
                      />
                    </button>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>
    </aside>
  );
}

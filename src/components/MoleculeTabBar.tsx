import React, { useEffect, useRef } from 'react';
import { Plus, X } from 'lucide-react';
import { MoleculeTabSession } from '../types/quantum';
import { localizeDemoName, useI18n } from '../i18n';

interface MoleculeTabBarProps {
  tabs: MoleculeTabSession[];
  activeTabId: string | null;
  onSelectTab: (tabId: string) => void;
  onCloseTab: (tabId: string) => void;
  onOpenFile: () => void;
}

export const MoleculeTabBar: React.FC<MoleculeTabBarProps> = ({
  tabs,
  activeTabId,
  onSelectTab,
  onCloseTab,
  onOpenFile,
}) => {
  const { t, locale } = useI18n();
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const tabRefs = useRef<Map<string, HTMLDivElement>>(new Map());

  useEffect(() => {
    if (!activeTabId) return;
    const el = tabRefs.current.get(activeTabId);
    if (el) {
      el.scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: 'smooth' });
    }
  }, [activeTabId, tabs.length]);

  if (tabs.length === 0) return null;

  const handleWheel = (e: React.WheelEvent<HTMLDivElement>) => {
    if (!scrollRef.current) return;
    if (Math.abs(e.deltaY) > Math.abs(e.deltaX)) {
      scrollRef.current.scrollLeft += e.deltaY;
    }
  };

  return (
    <div
      role="tablist"
      aria-label={t('tabs.barAria')}
      className="h-9 shrink-0 flex items-center justify-between gap-2 px-3 bg-[#F1F5F9] border-b border-slate-200 select-none z-20"
    >
      <div
        ref={scrollRef}
        onWheel={handleWheel}
        className="flex-1 flex items-center gap-1 overflow-x-auto min-w-0 py-1"
      >
        {tabs.map((tab) => {
          const isActive = tab.id === activeTabId;
          const ds = tab.dataset;
          const displayName =
            ds.sourceFormat === 'demo' ? localizeDemoName(ds.id, locale) : ds.name;
          const tooltip = `${displayName} (${ds.formula} · ${ds.atoms.length} ${t('common.atomsShort')}) — ${ds.sourceFile}`;

          return (
            <div
              key={tab.id}
              ref={(node) => {
                if (node) tabRefs.current.set(tab.id, node);
                else tabRefs.current.delete(tab.id);
              }}
              role="tab"
              aria-selected={isActive}
              tabIndex={isActive ? 0 : -1}
              title={tooltip}
              onClick={() => onSelectTab(tab.id)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  onSelectTab(tab.id);
                }
              }}
              onAuxClick={(e) => {
                if (e.button === 1) {
                  e.preventDefault();
                  onCloseTab(tab.id);
                }
              }}
              className={`group inline-flex items-center gap-2 h-7 px-2.5 rounded-md border text-xs transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1D4ED8]/40 ${
                isActive
                  ? 'bg-white border-slate-200 text-[#1D4ED8] font-semibold shadow-2xs'
                  : 'bg-transparent border-transparent text-slate-600 font-medium hover:bg-white/75 hover:text-slate-900'
              }`}
            >
              <span className="truncate max-w-[165px]">{displayName}</span>
              <span
                className={`font-mono tabular-nums text-[11px] hidden sm:inline ${
                  isActive ? 'text-slate-500 font-normal' : 'text-slate-400'
                }`}
              >
                {ds.formula}
              </span>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onCloseTab(tab.id);
                }}
                className={`p-0.5 rounded transition-colors cursor-pointer ${
                  isActive
                    ? 'text-slate-400 hover:bg-slate-100 hover:text-slate-700'
                    : 'text-slate-400 opacity-70 group-hover:opacity-100 hover:bg-slate-200/70 hover:text-slate-800'
                }`}
                title={t('tabs.closeTab')}
                aria-label={`${t('tabs.closeTab')}: ${displayName}`}
              >
                <X className="h-3 w-3" />
              </button>
            </div>
          );
        })}

        <button
          type="button"
          onClick={onOpenFile}
          className="inline-flex items-center justify-center h-7 w-7 rounded-md border border-transparent text-slate-500 hover:bg-white hover:border-slate-200 hover:text-slate-900 transition-colors shrink-0 cursor-pointer"
          title={t('tabs.addFile')}
          aria-label={t('tabs.addFile')}
        >
          <Plus className="h-3.5 w-3.5" />
        </button>
      </div>

      <div className="hidden md:flex items-center gap-2 pr-1 text-[11px] font-mono tabular-nums text-slate-500 shrink-0">
        <span>{t('tabs.count', { count: tabs.length })}</span>
      </div>
    </div>
  );
};

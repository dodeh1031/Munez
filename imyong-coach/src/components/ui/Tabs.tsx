"use client";

import { Fragment } from "react";
import clsx from "clsx";

export interface TabItem<T extends string> {
  id: T;
  label: string;
  count?: number;
  /** "more": 자주 보지 않는 탭 — 구분선 뒤에 작게 (모두 같은 탭 목록이라 키보드·화면 읽기는 그대로) */
  group?: "more";
}

export function Tabs<T extends string>({
  tabs,
  value,
  onChange,
  label,
  idPrefix,
  moreLabel = "자세히",
}: {
  tabs: TabItem<T>[];
  value: T;
  onChange: (id: T) => void;
  label: string;
  idPrefix: string;
  moreLabel?: string;
}) {
  const firstMore = tabs.findIndex((t) => t.group === "more");
  return (
    <div role="tablist" aria-label={label} className="flex flex-wrap items-center gap-1 rounded-xl bg-slate-100 p-1">
      {tabs.map((tab, i) => {
        const selected = tab.id === value;
        const more = tab.group === "more";
        return (
          <Fragment key={tab.id}>
            {i === firstMore && (
              <span className="flex items-center gap-1 pl-1 pr-0.5 text-[11px] font-medium text-slate-400" aria-hidden>
                <span className="h-4 w-px bg-slate-300" />
                {moreLabel}
              </span>
            )}
            <button
              type="button"
              role="tab"
              id={`${idPrefix}-tab-${tab.id}`}
              aria-selected={selected}
              aria-controls={`${idPrefix}-panel`}
              data-group={more ? "more" : "main"}
              onClick={() => onChange(tab.id)}
              className={clsx(
                "flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg font-medium transition-colors",
                more ? "px-2.5 py-1 text-xs" : "px-3 py-1.5 text-sm",
                selected ? "bg-white text-slate-900 shadow-sm" : more ? "text-slate-400 hover:text-slate-700" : "text-slate-500 hover:text-slate-800",
              )}
            >
              {tab.label}
              {tab.count !== undefined && (
                <span
                  className={clsx(
                    "rounded-full px-1.5 text-xs tabular-nums",
                    selected ? "bg-indigo-50 text-indigo-700" : "bg-slate-200 text-slate-500",
                  )}
                >
                  {tab.count}
                </span>
              )}
            </button>
          </Fragment>
        );
      })}
    </div>
  );
}

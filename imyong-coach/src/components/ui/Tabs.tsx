"use client";

import { Fragment, useEffect, useRef, useState } from "react";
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
  // 휴대폰: 탭을 한 줄로 두고 옆으로 밀어 보기 (더 있으면 오른쪽 끝을 흐리게)
  const listRef = useRef<HTMLDivElement>(null);
  const [moreRight, setMoreRight] = useState(false);
  const measure = () => {
    const el = listRef.current;
    if (el) setMoreRight(el.scrollWidth - el.clientWidth - el.scrollLeft > 4);
  };
  useEffect(() => {
    const el = listRef.current;
    if (!el || typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(() => measure());
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return (
    <div className="relative">
      <div
        ref={listRef}
        role="tablist"
        aria-label={label}
        onScroll={measure}
        className="flex items-center gap-1 overflow-x-auto rounded-xl bg-slate-100 p-1 [scrollbar-width:none] sm:flex-wrap sm:overflow-visible [&::-webkit-scrollbar]:hidden"
      >
      {tabs.map((tab, i) => {
        const selected = tab.id === value;
        const more = tab.group === "more";
        return (
          <Fragment key={tab.id}>
            {i === firstMore && (
              <span className="flex items-center gap-1 pl-1 pr-0.5 text-[11px] font-medium text-slate-500" aria-hidden>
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
              onClick={(e) => {
                onChange(tab.id);
                e.currentTarget.scrollIntoView({ block: "nearest", inline: "nearest", behavior: "smooth" });
              }}
              className={clsx(
                "flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg font-medium transition-colors",
                more ? "px-2.5 py-1 text-xs" : "px-3 py-1.5 text-sm",
                selected ? "bg-white text-slate-900 shadow-sm" : "text-slate-500 hover:text-slate-800",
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
      {moreRight && (
        <span
          className="pointer-events-none absolute inset-y-0 right-0 w-8 rounded-r-xl bg-gradient-to-l from-slate-100 to-transparent sm:hidden"
          aria-hidden
        />
      )}
    </div>
  );
}

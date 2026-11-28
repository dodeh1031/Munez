import clsx from "clsx";
import { ArrowDown, ArrowUp, Minus } from "lucide-react";

/** 변화량 표시: ▲ +2 / ▼ −1 / – 변화 없음 (색만이 아니라 화살표·부호로도 구분) */
export function Delta({
  value,
  digits = 0,
  unit = "",
  compact = false,
}: {
  value: number;
  digits?: number;
  unit?: string;
  /** 표 안처럼 좁은 곳: '변화 없음' 대신 '0' */
  compact?: boolean;
}) {
  const rounded = Number(value.toFixed(digits));
  if (rounded === 0) {
    return (
      <span className="inline-flex items-center gap-0.5 text-slate-500">
        <Minus className="size-3" aria-hidden /> {compact ? "0" : "변화 없음"}
      </span>
    );
  }
  const up = rounded > 0;
  return (
    <span className={clsx("inline-flex items-center gap-0.5 font-medium", up ? "text-emerald-700" : "text-rose-600")}>
      {up ? <ArrowUp className="size-3" aria-hidden /> : <ArrowDown className="size-3" aria-hidden />}
      {up ? "+" : ""}
      {rounded.toFixed(digits)}
      {unit}
      <span className="sr-only">{up ? " 상승" : " 하락"}</span>
    </span>
  );
}

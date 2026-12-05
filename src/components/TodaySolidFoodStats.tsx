import { Card, CardContent } from "@/components/ui/card";

/**
 * 「今日辅食」统计卡（服务端组件）。
 *
 * 数据在 page.tsx（force-dynamic）服务端算好传入，与「今日喝奶」统计并列。
 */
export default function TodaySolidFoodStats({
  records,
}: {
  records: ReadonlyArray<{ name: string }>;
}) {
  const names = Array.from(new Set(records.map((record) => record.name)));

  return (
    <Card>
      <CardContent className="flex flex-col gap-1 py-4">
        <div className="flex items-center justify-between">
          <span className="text-xs text-muted-foreground">今日辅食</span>
          <span className="text-sm text-muted-foreground">
            {records.length > 0 ? `共 ${records.length} 次` : "还没有记录"}
          </span>
        </div>
        <span className="text-2xl font-semibold text-primary">
          {names.length > 0 ? names.slice(0, 5).join("、") : "—"}
        </span>
        <span className="text-xs text-muted-foreground/70">
          周期：今天 0 点 – 24 点 · 最多显示 5 种
        </span>
      </CardContent>
    </Card>
  );
}

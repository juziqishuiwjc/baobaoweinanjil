import Image from "next/image";
import { getRecentRecords, getTodayRecords } from "@/actions/feeding";
import { getRecentSolidFoods, getTodaySolidFoods } from "@/actions/solid-food";
import { getRecentGrowthRecords } from "@/actions/growth";
import { getPhotos } from "@/actions/photo";
import FeedingTimer from "@/components/FeedingTimer";
import FeedingForm from "@/components/FeedingForm";
import FeedingRecordActions from "@/components/FeedingRecordActions";
import TodayFeedingStats from "@/components/TodayFeedingStats";
import SolidFoodForm from "@/components/SolidFoodForm";
import SolidFoodRecordActions from "@/components/SolidFoodRecordActions";
import TodaySolidFoodStats from "@/components/TodaySolidFoodStats";
import GrowthForm from "@/components/GrowthForm";
import GrowthRecordActions from "@/components/GrowthRecordActions";
import PhotoUploader from "@/components/PhotoUploader";
import PhotoGrid from "@/components/PhotoGrid";
import { formatFriendlyTime } from "@/lib/datetime";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

// 首页依赖数据库查询（喂养/辅食/成长/照片），构建时不可预渲染。
// 强制按请求时动态渲染，跳过 build 阶段的静态预生成。
export const dynamic = "force-dynamic";

/** 合并时间线中的一条：喂奶或辅食 */
type TimelineItem =
  | {
      kind: "milk";
      id: string;
      time: Date;
      amount: number | null;
    }
  | {
      kind: "solid";
      id: string;
      time: Date;
      name: string;
      amount: string | null;
      note: string | null;
    };

/** 本地日期键（用于按天分组） */
function dayKey(date: Date): string {
  return `${date.getFullYear()}-${date.getMonth()}-${date.getDate()}`;
}

/** 分组标题：今天 / 昨天 / M月D日（服务端渲染，无 hydration 风险） */
function dayLabel(date: Date): string {
  const now = new Date();
  const startOfToday = new Date(
    now.getFullYear(),
    now.getMonth(),
    now.getDate(),
  ).getTime();
  const startOfThat = new Date(
    date.getFullYear(),
    date.getMonth(),
    date.getDate(),
  ).getTime();
  const diffDays = Math.round((startOfToday - startOfThat) / 86_400_000);

  if (diffDays === 0) return "今天";
  if (diffDays === 1) return "昨天";
  return `${date.getMonth() + 1}月${date.getDate()}日`;
}

/** 成长较上次的变化文案（无上次/缺项时不显示） */
function formatDelta(
  current: number | null,
  previous: number | null,
  unit: string,
): string | null {
  if (current === null || previous === null) return null;
  const delta = Math.round((current - previous) * 100) / 100;
  return `${delta >= 0 ? "+" : ""}${delta} ${unit}`;
}

export default async function Home() {
  // 六组数据相互独立，可并发查询
  const [records, todayRecords, solidFoods, todaySolidFoods, growthRecords, photos] =
    await Promise.all([
      getRecentRecords(),
      getTodayRecords(),
      getRecentSolidFoods(),
      getTodaySolidFoods(),
      getRecentGrowthRecords(),
      getPhotos(),
    ]);
  const latestRecord = records[0] ?? null;

  // 喂奶 + 辅食按时间倒序合并，按天分组（最近 60 条）
  const timeline: TimelineItem[] = [
    ...records.map((record) => ({
      kind: "milk" as const,
      id: record.id,
      time: record.time,
      amount: record.amount,
    })),
    ...solidFoods.map((food) => ({
      kind: "solid" as const,
      id: food.id,
      time: food.time,
      name: food.name,
      amount: food.amount,
      note: food.note,
    })),
  ]
    .sort((a, b) => b.time.getTime() - a.time.getTime())
    .slice(0, 60);

  const groups: Array<{
    key: string;
    label: string;
    items: TimelineItem[];
  }> = [];
  for (const item of timeline) {
    const key = dayKey(item.time);
    const last = groups[groups.length - 1];
    if (last !== undefined && last.key === key) {
      last.items.push(item);
    } else {
      groups.push({ key, label: dayLabel(item.time), items: [item] });
    }
  }

  const latestGrowth = growthRecords[0] ?? null;
  const previousGrowth = growthRecords[1] ?? null;
  const heightDelta = formatDelta(
    latestGrowth?.height ?? null,
    previousGrowth?.height ?? null,
    "cm",
  );
  const weightDelta = formatDelta(
    latestGrowth?.weight ?? null,
    previousGrowth?.weight ?? null,
    "kg",
  );
  const headDelta = formatDelta(
    latestGrowth?.headCircum ?? null,
    previousGrowth?.headCircum ?? null,
    "cm",
  );

  return (
    <main className="flex min-h-screen w-full justify-center bg-muted/40">
      {/* 手机壳容器：移动端铺满；桌面端居中、max-w-md、圆角 + 软阴影 */}
      <div className="flex w-full max-w-md flex-col gap-6 bg-background px-5 py-8 shadow-lg shadow-primary/5 ring-1 ring-black/5 sm:my-4 sm:min-h-[calc(100vh-2rem)] sm:rounded-2xl">
        {/* Header（含宝宝头像） */}
        <header className="flex flex-col items-center gap-1 text-center">
          <Image
            src="/avatar.jpg"
            alt="书熠"
            width={64}
            height={64}
            className="mb-2 h-16 w-16 rounded-full border-2 border-primary/20 object-cover shadow-sm"
          />
          <h1 className="text-2xl font-semibold tracking-tight">书熠的喂养记录</h1>
          <p className="text-sm text-muted-foreground">配方奶 · 辅食 · 成长相册</p>
        </header>

        {/* 顶部 Tabs：喂养 / 成长 / 相册 三大功能切换 */}
        <Tabs defaultValue="feeding" className="gap-4">
          <TabsList className="grid h-12 w-full grid-cols-3">
            <TabsTrigger value="feeding" className="text-base">
              🍲 喂养
            </TabsTrigger>
            <TabsTrigger value="growth" className="text-base">
              📏 成长
            </TabsTrigger>
            <TabsTrigger value="photos" className="text-base">
              📷 相册
            </TabsTrigger>
          </TabsList>

          {/* Tab 1：喂养（倒计时 + 今日统计 + 喂奶/辅食录入 + 合并时间线） */}
          <TabsContent value="feeding" className="flex flex-col gap-6">
            {/* 倒计时表盘 */}
            <FeedingTimer lastFeedTime={latestRecord?.time ?? null} />

            {/* 今日统计（0-24 点为一天，未填奶量按 150ml 计） */}
            <TodayFeedingStats records={todayRecords} />
            <TodaySolidFoodStats records={todaySolidFoods} />

            {/* 喂奶录入 */}
            <section className="flex flex-col gap-3">
              <h2 className="text-sm font-semibold text-foreground/80">🍼 喂奶记录</h2>
              <FeedingForm />
            </section>

            {/* 辅食录入（名称/时间自定义，食量与备注可留空） */}
            <section className="flex flex-col gap-3">
              <h2 className="text-sm font-semibold text-foreground/80">🥣 辅食记录</h2>
              <SolidFoodForm />
            </section>

            {/* 喂奶 + 辅食合并时间线（按天分组，逐条编辑/删除） */}
            <section className="flex flex-col gap-3">
              {timeline.length === 0 ? (
                <Card>
                  <CardContent className="py-10 text-center text-sm text-muted-foreground">
                    还没有记录，喂奶或吃辅食后会显示在这里
                  </CardContent>
                </Card>
              ) : (
                <Card>
                  <CardHeader>
                    <CardTitle>今日记录</CardTitle>
                  </CardHeader>
                  <CardContent className="flex flex-col">
                    {groups.map((group) => (
                      <div key={group.key} className="flex flex-col">
                        <div className="border-b border-border pb-1 pt-3 text-xs font-medium text-muted-foreground first:pt-0">
                          {group.label}
                        </div>
                        <div className="flex flex-col divide-y divide-border">
                          {group.items.map((item) =>
                            item.kind === "milk" ? (
                              <div
                                key={item.id}
                                className="flex items-center justify-between gap-2 py-3"
                              >
                                <div className="flex min-w-0 flex-col gap-0.5">
                                  <span className="text-sm text-foreground/90">
                                    🍼 {formatFriendlyTime(item.time)}
                                  </span>
                                  <span className="text-xs text-muted-foreground">
                                    {item.amount != null
                                      ? `${item.amount} ml`
                                      : "未记录奶量"}
                                  </span>
                                </div>
                                <FeedingRecordActions
                                  record={{
                                    id: item.id,
                                    amount: item.amount,
                                    time: item.time,
                                  }}
                                />
                              </div>
                            ) : (
                              <div
                                key={item.id}
                                className="flex items-center justify-between gap-2 py-3"
                              >
                                <div className="flex min-w-0 flex-col gap-0.5">
                                  <span className="truncate text-sm text-foreground/90">
                                    🥣 {formatFriendlyTime(item.time)} · {item.name}
                                  </span>
                                  <span className="truncate text-xs text-muted-foreground">
                                    {[
                                      item.amount,
                                      item.note !== null && item.note !== ""
                                        ? `备注：${item.note}`
                                        : null,
                                    ]
                                      .filter((part) => part !== null && part !== "")
                                      .join(" · ") || "未填食量"}
                                  </span>
                                </div>
                                <SolidFoodRecordActions
                                  record={{
                                    id: item.id,
                                    name: item.name,
                                    amount: item.amount,
                                    time: item.time,
                                    note: item.note,
                                  }}
                                />
                              </div>
                            ),
                          )}
                        </div>
                      </div>
                    ))}
                  </CardContent>
                </Card>
              )}
            </section>
          </TabsContent>

          {/* Tab 2：成长（最新对比 + 录入 + 历史） */}
          <TabsContent value="growth" className="flex flex-col gap-6">
            <Card>
              <CardContent className="flex flex-col gap-2 py-4">
                <span className="text-xs text-muted-foreground">最近一次测量</span>
                {latestGrowth === null ? (
                  <span className="text-sm text-muted-foreground">
                    还没有成长记录，填一份吧
                  </span>
                ) : (
                  <>
                    <div className="flex items-end gap-4">
                      <span className="text-2xl font-semibold text-primary">
                        {latestGrowth.height != null
                          ? `${latestGrowth.height} cm`
                          : "—"}
                      </span>
                      <span className="text-2xl font-semibold text-primary">
                        {latestGrowth.weight != null
                          ? `${latestGrowth.weight} kg`
                          : "—"}
                      </span>
                    </div>
                    <div className="flex flex-wrap gap-2 text-xs text-muted-foreground">
                      <span>{formatFriendlyTime(latestGrowth.measuredAt)}</span>
                      {latestGrowth.headCircum != null && (
                        <span>头围 {latestGrowth.headCircum} cm</span>
                      )}
                      {[heightDelta, weightDelta, headDelta]
                        .filter((delta) => delta !== null)
                        .map((delta, index) => (
                          <span key={index}>较上次 {delta}</span>
                        ))}
                    </div>
                  </>
                )}
              </CardContent>
            </Card>

            <section className="flex flex-col gap-3">
              <h2 className="text-sm font-semibold text-foreground/80">记录成长</h2>
              <GrowthForm />
            </section>

            <section className="flex flex-col gap-3">
              {growthRecords.length === 0 ? (
                <Card>
                  <CardContent className="py-10 text-center text-sm text-muted-foreground">
                    还没有成长记录
                  </CardContent>
                </Card>
              ) : (
                <Card>
                  <CardHeader>
                    <CardTitle>成长历史</CardTitle>
                  </CardHeader>
                  <CardContent className="flex flex-col divide-y divide-border">
                    {growthRecords.map((record) => (
                      <div
                        key={record.id}
                        className="flex items-center justify-between gap-2 py-3"
                      >
                        <div className="flex min-w-0 flex-col gap-0.5">
                          <span className="text-sm text-foreground/90">
                            {formatFriendlyTime(record.measuredAt)}
                          </span>
                          <span className="text-xs text-muted-foreground">
                            {[
                              record.height != null
                                ? `身高 ${record.height} cm`
                                : null,
                              record.weight != null
                                ? `体重 ${record.weight} kg`
                                : null,
                              record.headCircum != null
                                ? `头围 ${record.headCircum} cm`
                                : null,
                            ]
                              .filter((part) => part !== null)
                              .join(" · ") || "无测量数据"}
                          </span>
                          {record.note !== null && record.note !== "" && (
                            <span className="truncate text-xs text-muted-foreground/70">
                              备注：{record.note}
                            </span>
                          )}
                        </div>
                        <GrowthRecordActions
                          record={{
                            id: record.id,
                            height: record.height,
                            weight: record.weight,
                            headCircum: record.headCircum,
                            note: record.note,
                            measuredAt: record.measuredAt,
                          }}
                        />
                      </div>
                    ))}
                  </CardContent>
                </Card>
              )}
            </section>
          </TabsContent>

          {/* Tab 3：成长相册（上传 + 网格浏览 + 查看大图/删除） */}
          <TabsContent value="photos" className="flex flex-col gap-4">
            {/* 上传入口（选择即压缩预览，确认后入库） */}
            <PhotoUploader />

            {/* 照片网格（最近 60 张，缩略图加载；空态给引导文案） */}
            {photos.length === 0 ? (
              <Card>
                <CardContent className="py-10 text-center text-sm text-muted-foreground">
                  还没有照片，上传第一张宝宝照片吧
                </CardContent>
              </Card>
            ) : (
              <PhotoGrid photos={photos} />
            )}
          </TabsContent>
        </Tabs>
      </div>
    </main>
  );
}

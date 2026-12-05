"use client";

import { useState, useTransition } from "react";
import { Pencil, Trash2 } from "lucide-react";
import { deleteFeedingRecord, updateFeedingRecord } from "@/actions/feeding";
import ConfirmDialog from "@/components/ConfirmDialog";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { parseLocalInputValue, toLocalInputValue } from "@/lib/datetime";

/** 喂奶记录中「编辑/删除」所需的最小字段 */
export interface EditableFeedingRecord {
  id: string;
  amount: number | null;
  time: Date;
}

/**
 * 单条喂奶记录的编辑/删除按钮（客户端组件）。
 *
 * 时间/奶量在弹窗打开时才从 props 写入 state（客户端独占），
 * SSR 首帧只渲染空表单，避免 hydration 不一致。
 */
export default function FeedingRecordActions({
  record,
}: {
  record: EditableFeedingRecord;
}) {
  const [open, setOpen] = useState(false);
  const [timeValue, setTimeValue] = useState("");
  const [amount, setAmount] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  function handleOpenChange(next: boolean) {
    setOpen(next);
    if (next) {
      setTimeValue(toLocalInputValue(new Date(record.time)));
      setAmount(record.amount === null ? "" : String(record.amount));
      setError(null);
    }
  }

  function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);

    const date = parseLocalInputValue(timeValue);
    if (date === null) {
      setError("请选择有效的喂奶时间");
      return;
    }
    if (date.getTime() > Date.now() + 60 * 1000) {
      setError("喂奶时间不能晚于现在");
      return;
    }

    const trimmed = amount.trim();
    let amountValue: number | null = null;
    if (trimmed !== "") {
      const parsed = Number(trimmed);
      if (!Number.isFinite(parsed) || parsed <= 0) {
        setError("奶量必须是正数");
        return;
      }
      amountValue = parsed;
    }

    startTransition(async () => {
      try {
        await updateFeedingRecord(record.id, amountValue, date);
        setOpen(false);
      } catch {
        setError("保存失败，请重试");
      }
    });
  }

  return (
    <div className="flex shrink-0 items-center gap-0.5">
      <Dialog open={open} onOpenChange={handleOpenChange}>
        <DialogTrigger asChild>
          <button
            type="button"
            aria-label="编辑这条喂奶记录"
            className="rounded-md p-1.5 text-muted-foreground transition-colors hover:text-foreground"
          >
            <Pencil aria-hidden className="size-3.5" />
          </button>
        </DialogTrigger>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>编辑喂奶记录</DialogTitle>
            <DialogDescription>可改正记错的时间或奶量。</DialogDescription>
          </DialogHeader>
          <form onSubmit={onSubmit} className="flex flex-col gap-3">
            <label className="flex flex-col gap-1.5">
              <span className="text-xs font-medium text-muted-foreground">
                喂奶时间
              </span>
              <Input
                type="datetime-local"
                required
                value={timeValue}
                onChange={(event) => setTimeValue(event.target.value)}
                disabled={isPending}
                className="h-11 text-base"
              />
            </label>
            <label className="flex flex-col gap-1.5">
              <span className="text-xs font-medium text-muted-foreground">
                奶量（ml，可不填）
              </span>
              <Input
                type="number"
                inputMode="numeric"
                min={0}
                step={1}
                placeholder="不填则仅记录时间"
                value={amount}
                onChange={(event) => setAmount(event.target.value)}
                disabled={isPending}
                className="h-11 text-base"
              />
            </label>
            {error !== null && (
              <p className="text-xs text-destructive" role="alert">
                {error}
              </p>
            )}
            <DialogFooter className="-mx-4 -mb-4 mt-2">
              <Button
                type="submit"
                size="lg"
                disabled={isPending}
                className="h-12 w-full text-base font-semibold"
              >
                {isPending ? "保存中…" : "保存修改"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        trigger={
          <button
            type="button"
            aria-label="删除这条喂奶记录"
            className="rounded-md p-1.5 text-destructive/70 transition-colors hover:text-destructive"
          >
            <Trash2 aria-hidden className="size-3.5" />
          </button>
        }
        title="删除这条喂奶记录？"
        description="删除后今日喝奶统计与倒计时会立即重算，此操作不可撤销。"
        onConfirm={() => deleteFeedingRecord(record.id)}
      />
    </div>
  );
}

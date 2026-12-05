"use client";

import { useState, useTransition } from "react";
import { Pencil, Trash2 } from "lucide-react";
import { deleteGrowthRecord, updateGrowthRecord } from "@/actions/growth";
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

/** 成长记录中「编辑/删除」所需的最小字段 */
export interface EditableGrowthRecord {
  id: string;
  height: number | null;
  weight: number | null;
  headCircum: number | null;
  note: string | null;
  measuredAt: Date;
}

function parseMeasure(
  raw: string,
  max: number,
  label: string,
): { value: number | null; error?: string } {
  const trimmed = raw.trim();
  if (trimmed === "") return { value: null };
  const value = Number(trimmed);
  if (!Number.isFinite(value) || value <= 0 || value > max) {
    return { value: null, error: `${label}数值不合法` };
  }
  return { value };
}

/** 单条成长记录的编辑/删除按钮（客户端组件） */
export default function GrowthRecordActions({
  record,
}: {
  record: EditableGrowthRecord;
}) {
  const [open, setOpen] = useState(false);
  const [height, setHeight] = useState("");
  const [weight, setWeight] = useState("");
  const [headCircum, setHeadCircum] = useState("");
  const [note, setNote] = useState("");
  const [timeValue, setTimeValue] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  function handleOpenChange(next: boolean) {
    setOpen(next);
    if (next) {
      setHeight(record.height === null ? "" : String(record.height));
      setWeight(record.weight === null ? "" : String(record.weight));
      setHeadCircum(record.headCircum === null ? "" : String(record.headCircum));
      setNote(record.note ?? "");
      setTimeValue(toLocalInputValue(new Date(record.measuredAt)));
      setError(null);
    }
  }

  function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);

    const h = parseMeasure(height, 250, "身高");
    const w = parseMeasure(weight, 100, "体重");
    const c = parseMeasure(headCircum, 100, "头围");
    const measureError = h.error ?? w.error ?? c.error;
    if (measureError !== undefined) {
      setError(measureError);
      return;
    }
    if (h.value === null && w.value === null && c.value === null) {
      setError("身高、体重、头围至少填一项");
      return;
    }

    const date = parseLocalInputValue(timeValue);
    if (date === null) {
      setError("请选择有效的测量时间");
      return;
    }
    if (date.getTime() > Date.now() + 60 * 1000) {
      setError("测量时间不能晚于现在");
      return;
    }

    startTransition(async () => {
      try {
        await updateGrowthRecord(
          record.id,
          h.value,
          w.value,
          c.value,
          note.trim(),
          date,
        );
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
            aria-label="编辑这条成长记录"
            className="rounded-md p-1.5 text-muted-foreground transition-colors hover:text-foreground"
          >
            <Pencil aria-hidden className="size-3.5" />
          </button>
        </DialogTrigger>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>编辑成长记录</DialogTitle>
            <DialogDescription>可改正记错的数值或测量日期。</DialogDescription>
          </DialogHeader>
          <form onSubmit={onSubmit} className="flex flex-col gap-3">
            <div className="flex gap-2">
              <Input
                type="number"
                inputMode="decimal"
                step={0.1}
                placeholder="身高(cm)"
                value={height}
                onChange={(event) => setHeight(event.target.value)}
                disabled={isPending}
                className="h-11 text-base"
              />
              <Input
                type="number"
                inputMode="decimal"
                step={0.01}
                placeholder="体重(kg)"
                value={weight}
                onChange={(event) => setWeight(event.target.value)}
                disabled={isPending}
                className="h-11 text-base"
              />
            </div>
            <Input
              type="number"
              inputMode="decimal"
              step={0.1}
              placeholder="头围(cm)，可留空"
              value={headCircum}
              onChange={(event) => setHeadCircum(event.target.value)}
              disabled={isPending}
              className="h-11 text-base"
            />
            <Input
              type="datetime-local"
              required
              value={timeValue}
              onChange={(event) => setTimeValue(event.target.value)}
              disabled={isPending}
              className="h-11 text-base"
            />
            <Input
              type="text"
              maxLength={200}
              placeholder="备注（可留空）"
              value={note}
              onChange={(event) => setNote(event.target.value)}
              disabled={isPending}
              className="h-11 text-base"
            />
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
            aria-label="删除这条成长记录"
            className="rounded-md p-1.5 text-destructive/70 transition-colors hover:text-destructive"
          >
            <Trash2 aria-hidden className="size-3.5" />
          </button>
        }
        title="删除这条成长记录？"
        description="删除后成长对比会立即重算，此操作不可撤销。"
        onConfirm={() => deleteGrowthRecord(record.id)}
      />
    </div>
  );
}

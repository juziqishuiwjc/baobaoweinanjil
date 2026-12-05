"use client";

import { useState, useTransition } from "react";
import { Pencil, Trash2 } from "lucide-react";
import {
  deleteSolidFoodRecord,
  updateSolidFoodRecord,
} from "@/actions/solid-food";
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

/** 辅食记录中「编辑/删除」所需的最小字段 */
export interface EditableSolidFoodRecord {
  id: string;
  name: string;
  amount: string | null;
  time: Date;
  note: string | null;
}

/** 单条辅食记录的编辑/删除按钮（客户端组件） */
export default function SolidFoodRecordActions({
  record,
}: {
  record: EditableSolidFoodRecord;
}) {
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [amount, setAmount] = useState("");
  const [note, setNote] = useState("");
  const [timeValue, setTimeValue] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  function handleOpenChange(next: boolean) {
    setOpen(next);
    if (next) {
      setName(record.name);
      setAmount(record.amount ?? "");
      setNote(record.note ?? "");
      setTimeValue(toLocalInputValue(new Date(record.time)));
      setError(null);
    }
  }

  function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);

    if (name.trim() === "") {
      setError("请填写辅食名称");
      return;
    }
    const date = parseLocalInputValue(timeValue);
    if (date === null) {
      setError("请选择有效的吃辅食时间");
      return;
    }
    if (date.getTime() > Date.now() + 60 * 1000) {
      setError("吃辅食时间不能晚于现在");
      return;
    }

    startTransition(async () => {
      try {
        await updateSolidFoodRecord(
          record.id,
          name.trim(),
          amount.trim(),
          date,
          note.trim(),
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
            aria-label="编辑这条辅食记录"
            className="rounded-md p-1.5 text-muted-foreground transition-colors hover:text-foreground"
          >
            <Pencil aria-hidden className="size-3.5" />
          </button>
        </DialogTrigger>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>编辑辅食记录</DialogTitle>
            <DialogDescription>
              名称、食量、时间、备注都可以改。
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={onSubmit} className="flex flex-col gap-3">
            <label className="flex flex-col gap-1.5">
              <span className="text-xs font-medium text-muted-foreground">
                辅食名称
              </span>
              <Input
                type="text"
                required
                maxLength={40}
                value={name}
                onChange={(event) => setName(event.target.value)}
                disabled={isPending}
                className="h-11 text-base"
              />
            </label>
            <label className="flex flex-col gap-1.5">
              <span className="text-xs font-medium text-muted-foreground">
                吃辅食时间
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
            <Input
              type="text"
              maxLength={30}
              placeholder="吃了多少（可留空）"
              value={amount}
              onChange={(event) => setAmount(event.target.value)}
              disabled={isPending}
              aria-label="吃多少，可留空"
              className="h-11 text-base"
            />
            <Input
              type="text"
              maxLength={200}
              placeholder="备注（可留空）"
              value={note}
              onChange={(event) => setNote(event.target.value)}
              disabled={isPending}
              aria-label="备注，可留空"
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
            aria-label="删除这条辅食记录"
            className="rounded-md p-1.5 text-destructive/70 transition-colors hover:text-destructive"
          >
            <Trash2 aria-hidden className="size-3.5" />
          </button>
        }
        title="删除这条辅食记录？"
        description="删除后今日辅食统计与记录时间线会立即更新，此操作不可撤销。"
        onConfirm={() => deleteSolidFoodRecord(record.id)}
      />
    </div>
  );
}

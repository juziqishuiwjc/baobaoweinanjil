"use client";

import { useState, useTransition, type ReactNode } from "react";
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

/**
 * 通用二次确认弹窗（客户端组件）。
 *
 * 删除类操作统一走这里：点触发按钮 → 弹窗说明后果 → 确认后执行异步操作。
 * 用 shadcn Dialog 而非 window.confirm，风格与全站统一、不会阻塞页面。
 */
export default function ConfirmDialog({
  trigger,
  title,
  description,
  confirmLabel = "确认删除",
  onConfirm,
}: {
  /** 触发按钮元素（单个 React 元素，供 DialogTrigger asChild 使用） */
  trigger: ReactNode;
  title: string;
  description?: string;
  confirmLabel?: string;
  onConfirm: () => Promise<void>;
}) {
  const [open, setOpen] = useState(false);
  const [error, setError] = useState("");
  const [isPending, startTransition] = useTransition();

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        if (next) setError("");
      }}
    >
      <DialogTrigger asChild>{trigger}</DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          {description !== undefined && (
            <DialogDescription>{description}</DialogDescription>
          )}
        </DialogHeader>
        {error !== "" && (
          <p className="text-xs text-destructive" role="alert">
            {error}
          </p>
        )}
        <DialogFooter className="-mx-4 -mb-4 mt-2">
          <Button
            type="button"
            variant="outline"
            size="lg"
            className="h-11 flex-1"
            onClick={() => setOpen(false)}
            disabled={isPending}
          >
            取消
          </Button>
          <Button
            type="button"
            variant="destructive"
            size="lg"
            className="h-11 flex-1"
            disabled={isPending}
            onClick={() => {
              startTransition(async () => {
                try {
                  await onConfirm();
                  setOpen(false);
                } catch {
                  setError("操作失败，请重试");
                }
              });
            }}
          >
            {isPending ? "处理中…" : confirmLabel}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

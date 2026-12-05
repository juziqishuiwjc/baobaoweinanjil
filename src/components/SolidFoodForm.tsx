"use client";

import { useState, useTransition } from "react";
import { History } from "lucide-react";
import { addSolidFoodRecord } from "@/actions/solid-food";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  parseLocalInputValue,
  toLocalInputValue,
} from "@/lib/datetime";

/** 表单共用的输入状态 */
interface FormState {
  name: string;
  amount: string;
  note: string;
  timeValue: string;
  error: string | null;
}

function emptyForm(): FormState {
  return { name: "", amount: "", note: "", timeValue: "", error: null };
}

/** 校验通过的辅食数据 */
interface ValidatedSolidFood {
  name: string;
  amount: string;
  note: string;
  time: Date;
}

/** 判别联合：ok=false 带错误信息，ok=true 带校验后的数据 */
type ValidateResult =
  | { ok: false; error: string }
  | { ok: true; value: ValidatedSolidFood };

/** 校验表单：名称必填；时间可留空（留空用 defaultTime），填了则不能晚于现在 */
function validate(form: FormState, defaultTime?: Date): ValidateResult {
  const trimmedName = form.name.trim();
  if (trimmedName === "") {
    return { ok: false, error: "请填写辅食名称" };
  }

  let time = defaultTime ?? new Date();
  if (form.timeValue !== "") {
    const parsed = parseLocalInputValue(form.timeValue);
    if (parsed === null) {
      return { ok: false, error: "请选择有效的吃辅食时间" };
    }
    if (parsed.getTime() > Date.now() + 60 * 1000) {
      return { ok: false, error: "吃辅食时间不能晚于现在" };
    }
    time = parsed;
  }

  return {
    ok: true,
    value: {
      name: trimmedName,
      amount: form.amount.trim(),
      note: form.note.trim(),
      time,
    },
  };
}

/**
 * 辅食快速录入（客户端组件）。
 *
 * 名称自由输入（必填），食量用自由文本（如「半碗」「2勺」）可留空，
 * 备注可留空；支持「补记之前辅食」自定义历史时间。
 */
export default function SolidFoodForm() {
  const [form, setForm] = useState<FormState>(emptyForm);
  const [isPending, startTransition] = useTransition();

  function setField<K extends keyof FormState>(key: K, value: FormState[K]) {
    setForm((prev) => ({ ...prev, [key]: value, error: null }));
  }

  function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const result = validate(form);
    if (!result.ok) {
      setForm((prev) => ({ ...prev, error: result.error }));
      return;
    }
    const { name, amount, note, time } = result.value;

    startTransition(async () => {
      try {
        await addSolidFoodRecord(name, amount, time, note);
        setForm(emptyForm());
      } catch (err) {
        setForm((prev) => ({
          ...prev,
          error: err instanceof Error ? err.message : "保存失败，请重试",
        }));
      }
    });
  }

  return (
    <div className="flex flex-col gap-3">
      <form onSubmit={onSubmit} className="flex flex-col gap-3">
        <Input
          type="text"
          maxLength={40}
          placeholder="辅食名称，如：米粉"
          value={form.name}
          onChange={(event) => setField("name", event.target.value)}
          disabled={isPending}
          aria-label="辅食名称"
          className="h-12 text-base"
        />
        <div className="flex gap-2">
          <Input
            type="text"
            maxLength={30}
            placeholder="吃了多少（可留空）"
            value={form.amount}
            onChange={(event) => setField("amount", event.target.value)}
            disabled={isPending}
            aria-label="吃多少，可留空"
            className="h-11 text-base"
          />
          <Input
            type="text"
            maxLength={200}
            placeholder="备注（可留空）"
            value={form.note}
            onChange={(event) => setField("note", event.target.value)}
            disabled={isPending}
            aria-label="备注，可留空"
            className="h-11 text-base"
          />
        </div>
        <Button
          type="submit"
          size="lg"
          disabled={isPending}
          className="h-13 w-full text-base font-semibold"
        >
          {isPending ? "记录中…" : "🥣 记录本次辅食"}
        </Button>
      </form>

      <BackfillDialog disabled={isPending} />

      {form.error !== null && (
        <p className="text-xs text-destructive" role="alert">
          {form.error}
        </p>
      )}
    </div>
  );
}

/** 「补记之前辅食」弹窗：默认 1 小时前，可自定义历史时间 */
function BackfillDialog({ disabled }: { disabled: boolean }) {
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState<FormState>(emptyForm);
  const [maxValue, setMaxValue] = useState("");
  const [isPending, startTransition] = useTransition();

  function handleOpenChange(next: boolean) {
    setOpen(next);
    if (next) {
      setForm({
        ...emptyForm(),
        timeValue: toLocalInputValue(new Date(Date.now() - 60 * 60 * 1000)),
      });
      setMaxValue(toLocalInputValue(new Date()));
    }
  }

  function setField<K extends keyof FormState>(key: K, value: FormState[K]) {
    setForm((prev) => ({ ...prev, [key]: value, error: null }));
  }

  function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (form.timeValue === "") {
      setForm((prev) => ({ ...prev, error: "请选择吃辅食的时间" }));
      return;
    }
    const result = validate(form);
    if (!result.ok) {
      setForm((prev) => ({ ...prev, error: result.error }));
      return;
    }
    const { name, amount, note, time } = result.value;

    startTransition(async () => {
      try {
        await addSolidFoodRecord(name, amount, time, note);
        setOpen(false);
      } catch (err) {
        setForm((prev) => ({
          ...prev,
          error: err instanceof Error ? err.message : "保存失败，请重试",
        }));
      }
    });
  }

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogTrigger asChild>
        <Button
          type="button"
          variant="ghost"
          size="sm"
          disabled={disabled}
          className="text-muted-foreground hover:text-foreground"
        >
          <History aria-hidden className="size-4" />
          补记之前辅食
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>补记之前辅食</DialogTitle>
          <DialogDescription>
            为之前忘记记录的辅食补一条，名称、时间均可自定义（不能晚于现在）。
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
              placeholder="如：蛋黄"
              value={form.name}
              onChange={(event) => setField("name", event.target.value)}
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
              value={form.timeValue}
              max={maxValue}
              onChange={(event) => setField("timeValue", event.target.value)}
              disabled={isPending}
              className="h-11 text-base"
            />
          </label>
          <div className="flex gap-2">
            <Input
              type="text"
              maxLength={30}
              placeholder="吃了多少（可留空）"
              value={form.amount}
              onChange={(event) => setField("amount", event.target.value)}
              disabled={isPending}
              aria-label="吃多少，可留空"
              className="h-11 text-base"
            />
            <Input
              type="text"
              maxLength={200}
              placeholder="备注（可留空）"
              value={form.note}
              onChange={(event) => setField("note", event.target.value)}
              disabled={isPending}
              aria-label="备注，可留空"
              className="h-11 text-base"
            />
          </div>
          {form.error !== null && (
            <p className="text-xs text-destructive" role="alert">
              {form.error}
            </p>
          )}
          <DialogFooter className="-mx-4 -mb-4 mt-2">
            <Button
              type="submit"
              size="lg"
              disabled={isPending}
              className="h-12 w-full text-base font-semibold"
            >
              {isPending ? "保存中…" : "保存补记"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

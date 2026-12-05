"use client";

import { useState, useTransition } from "react";
import { addGrowthRecord } from "@/actions/growth";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { parseLocalInputValue } from "@/lib/datetime";

interface GrowthFormState {
  height: string;
  weight: string;
  headCircum: string;
  note: string;
  timeValue: string;
  error: string | null;
}

function emptyForm(): GrowthFormState {
  return {
    height: "",
    weight: "",
    headCircum: "",
    note: "",
    timeValue: "",
    error: null,
  };
}

/** 空值 → null；非法数值 → 错误信息 */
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

/**
 * 身高体重录入表单（客户端组件）。
 *
 * 三项测量值均可留空（至少填一项）；测量时间不填则为现在，
 * 也可填 datetime-local 补记（不能晚于现在）。
 */
export default function GrowthForm() {
  const [form, setForm] = useState<GrowthFormState>(emptyForm);
  const [isPending, startTransition] = useTransition();

  function setField<K extends keyof GrowthFormState>(
    key: K,
    value: GrowthFormState[K],
  ) {
    setForm((prev) => ({ ...prev, [key]: value, error: null }));
  }

  function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setForm((prev) => ({ ...prev, error: null }));

    const h = parseMeasure(form.height, 250, "身高");
    const w = parseMeasure(form.weight, 100, "体重");
    const c = parseMeasure(form.headCircum, 100, "头围");
    const measureError = h.error ?? w.error ?? c.error;
    if (measureError !== undefined) {
      setForm((prev) => ({ ...prev, error: measureError }));
      return;
    }
    if (h.value === null && w.value === null && c.value === null) {
      setForm((prev) => ({ ...prev, error: "身高、体重、头围至少填一项" }));
      return;
    }

    let measuredAt = new Date();
    if (form.timeValue !== "") {
      const parsed = parseLocalInputValue(form.timeValue);
      if (parsed === null) {
        setForm((prev) => ({ ...prev, error: "请选择有效的测量时间" }));
        return;
      }
      if (parsed.getTime() > Date.now() + 60 * 1000) {
        setForm((prev) => ({ ...prev, error: "测量时间不能晚于现在" }));
        return;
      }
      measuredAt = parsed;
    }

    startTransition(async () => {
      try {
        await addGrowthRecord(
          h.value,
          w.value,
          c.value,
          form.note.trim(),
          measuredAt,
        );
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
    <form onSubmit={onSubmit} className="flex flex-col gap-3">
      <div className="flex gap-2">
        <Input
          type="number"
          inputMode="decimal"
          min={0}
          max={250}
          step={0.1}
          placeholder="身高(cm)"
          value={form.height}
          onChange={(event) => setField("height", event.target.value)}
          disabled={isPending}
          aria-label="身高，厘米，可留空"
          className="h-11 text-base"
        />
        <Input
          type="number"
          inputMode="decimal"
          min={0}
          max={100}
          step={0.01}
          placeholder="体重(kg)"
          value={form.weight}
          onChange={(event) => setField("weight", event.target.value)}
          disabled={isPending}
          aria-label="体重，千克，可留空"
          className="h-11 text-base"
        />
      </div>
      <Input
        type="number"
        inputMode="decimal"
        min={0}
        max={100}
        step={0.1}
        placeholder="头围(cm)，可留空"
        value={form.headCircum}
        onChange={(event) => setField("headCircum", event.target.value)}
        disabled={isPending}
        aria-label="头围，厘米，可留空"
        className="h-11 text-base"
      />
      <Input
        type="datetime-local"
        placeholder="测量时间（不填为现在）"
        value={form.timeValue}
        onChange={(event) => setField("timeValue", event.target.value)}
        disabled={isPending}
        aria-label="测量时间，可留空"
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
      {form.error !== null && (
        <p className="text-xs text-destructive" role="alert">
          {form.error}
        </p>
      )}
      <Button
        type="submit"
        size="lg"
        disabled={isPending}
        className="h-13 w-full text-base font-semibold"
      >
        {isPending ? "记录中…" : "📏 记录成长数据"}
      </Button>
    </form>
  );
}

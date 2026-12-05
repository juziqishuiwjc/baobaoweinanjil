"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";

/**
 * 身高体重（成长）记录的 Server Actions。
 *
 * 身高/体重/头围各自可留空，但至少要填一项；测量时间支持补记。
 */

/** 历史列表展示上限 */
const RECORDS_TAKE = 100;
const MAX_NOTE_CHARS = 200;

/** 数值校验：空值返回 null，非法/超出合理范围抛错 */
function cleanMeasure(
  value: number | null | undefined,
  maxValue: number,
  label: string,
): number | null {
  if (value === null || value === undefined || value === 0) return null;
  if (!Number.isFinite(value) || value < 0 || value > maxValue) {
    throw new Error(`${label}数值不合法`);
  }
  return value;
}

function cleanNote(value: string | null | undefined): string | null {
  const trimmed = value?.trim() ?? "";
  return trimmed === "" ? null : trimmed.slice(0, MAX_NOTE_CHARS);
}

/** 最近 N 条成长记录（按测量时间倒序） */
export async function getRecentGrowthRecords() {
  return prisma.growthRecord.findMany({
    orderBy: { measuredAt: "desc" },
    take: RECORDS_TAKE,
  });
}

/**
 * 新增成长记录。height(cm) / weight(kg) / headCircum(cm) 至少填一项。
 * measuredAt 不传则取当前时间。
 */
export async function addGrowthRecord(
  height: number | null,
  weight: number | null,
  headCircum: number | null,
  note: string | null,
  measuredAt?: Date,
) {
  const h = cleanMeasure(height, 250, "身高");
  const w = cleanMeasure(weight, 100, "体重");
  const c = cleanMeasure(headCircum, 100, "头围");
  if (h === null && w === null && c === null) {
    throw new Error("身高、体重、头围至少填一项");
  }

  const record = await prisma.growthRecord.create({
    data: {
      height: h,
      weight: w,
      headCircum: c,
      note: cleanNote(note),
      measuredAt: measuredAt ?? new Date(),
    },
  });

  revalidatePath("/");
  return record;
}

/** 修改一条成长记录（不存在时静默返回） */
export async function updateGrowthRecord(
  id: string,
  height: number | null,
  weight: number | null,
  headCircum: number | null,
  note: string | null,
  measuredAt: Date,
) {
  const h = cleanMeasure(height, 250, "身高");
  const w = cleanMeasure(weight, 100, "体重");
  const c = cleanMeasure(headCircum, 100, "头围");
  if (h === null && w === null && c === null) {
    throw new Error("身高、体重、头围至少填一项");
  }

  const existing = await prisma.growthRecord.findUnique({ where: { id } });
  if (existing === null) return;

  await prisma.growthRecord.update({
    where: { id },
    data: {
      height: h,
      weight: w,
      headCircum: c,
      note: cleanNote(note),
      measuredAt,
    },
  });
  revalidatePath("/");
}

/** 删除一条成长记录（前端二次确认；幂等：不存在时静默返回） */
export async function deleteGrowthRecord(id: string) {
  const existing = await prisma.growthRecord.findUnique({ where: { id } });
  if (existing === null) return;

  await prisma.growthRecord.delete({ where: { id } });
  revalidatePath("/");
}

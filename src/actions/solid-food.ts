"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { getStartOfToday } from "@/lib/feeding";

/**
 * 辅食记录的 Server Actions。
 *
 * 辅食种类多、单位不统一，因此「名称」自由输入、「食量」用自由文本
 * 且可留空；时间支持补记（自定义历史时间）。
 */

/** 前端输入上限（服务端兜底，不信任客户端） */
const MAX_NAME_CHARS = 40;
const MAX_AMOUNT_CHARS = 30;
const MAX_NOTE_CHARS = 200;
/** 历史列表展示上限 */
const RECORDS_TAKE = 100;

/** 去空白、截断；空白存 null */
function cleanText(
  value: string | null | undefined,
  maxChars: number,
): string | null {
  const trimmed = value?.trim() ?? "";
  return trimmed === "" ? null : trimmed.slice(0, maxChars);
}

/** 最近 N 条辅食记录（时间倒序） */
export async function getRecentSolidFoods() {
  return prisma.solidFoodRecord.findMany({
    orderBy: { time: "desc" },
    take: RECORDS_TAKE,
  });
}

/** 今日（本地 0 点起）辅食记录，供今日统计使用 */
export async function getTodaySolidFoods() {
  return prisma.solidFoodRecord.findMany({
    where: { time: { gte: getStartOfToday() } },
    orderBy: { time: "asc" },
  });
}

/**
 * 新增辅食记录。名称必填（去空白后），食量/备注可留空。
 *
 * @param name   辅食名称（自由输入）
 * @param amount 食量描述（自由文本，可留空）
 * @param time   吃辅食的时间；不传则取当前时间
 * @param note   备注，可留空
 */
export async function addSolidFoodRecord(
  name: string,
  amount?: string | null,
  time?: Date,
  note?: string | null,
) {
  const cleanedName = cleanText(name, MAX_NAME_CHARS);
  if (cleanedName === null) {
    throw new Error("请填写辅食名称");
  }

  const record = await prisma.solidFoodRecord.create({
    data: {
      name: cleanedName,
      amount: cleanText(amount, MAX_AMOUNT_CHARS),
      time: time ?? new Date(),
      note: cleanText(note, MAX_NOTE_CHARS),
    },
  });

  revalidatePath("/");
  return record;
}

/** 修改一条辅食记录（名称/食量/时间/备注；不存在时静默返回） */
export async function updateSolidFoodRecord(
  id: string,
  name: string,
  amount: string | null,
  time: Date,
  note: string | null,
) {
  const cleanedName = cleanText(name, MAX_NAME_CHARS);
  if (cleanedName === null) {
    throw new Error("请填写辅食名称");
  }

  const existing = await prisma.solidFoodRecord.findUnique({ where: { id } });
  if (existing === null) return;

  await prisma.solidFoodRecord.update({
    where: { id },
    data: {
      name: cleanedName,
      amount: cleanText(amount, MAX_AMOUNT_CHARS),
      time,
      note: cleanText(note, MAX_NOTE_CHARS),
    },
  });
  revalidatePath("/");
}

/** 删除一条辅食记录（前端二次确认；幂等：不存在时静默返回） */
export async function deleteSolidFoodRecord(id: string) {
  const existing = await prisma.solidFoodRecord.findUnique({ where: { id } });
  if (existing === null) return;

  await prisma.solidFoodRecord.delete({ where: { id } });
  revalidatePath("/");
}

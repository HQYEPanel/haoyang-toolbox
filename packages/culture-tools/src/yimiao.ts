import raw from "./yimiao-data.json";

/** 儿童免疫规划时间表（国家免疫规划常见程序示意表；以当地疾控与接种证为准，非医疗建议）。 */

export type YimiaoVaccine = {
  id: string;
  nameZh: string;
  nameTw: string;
  nameEn: string;
  dose: string;
  notesZh?: string;
  notesEn?: string;
};

export type YimiaoAge = {
  id: string;
  ageMonths: number;
  labelZh: string;
  labelTw: string;
  labelEn: string;
  vaccines: YimiaoVaccine[];
};

type YimiaoFile = {
  updatedAt: string;
  note: string;
  ages: YimiaoAge[];
};

const data = raw as YimiaoFile;

export const YIMIAO_UPDATED_AT = data.updatedAt;
export const YIMIAO_AGES: YimiaoAge[] = data.ages;
export const YIMIAO_AGE_COUNT = YIMIAO_AGES.length;

export function yimiaoAgeLabel(age: YimiaoAge, locale: string): string {
  if (locale === "zh-TW") return age.labelTw || age.labelZh;
  if (locale.startsWith("en")) return age.labelEn || age.labelZh;
  return age.labelZh;
}

export function yimiaoVaccineName(v: YimiaoVaccine, locale: string): string {
  if (locale === "zh-TW") return v.nameTw || v.nameZh;
  if (locale.startsWith("en")) return v.nameEn || v.nameZh;
  return v.nameZh;
}

export function yimiaoVaccineNote(v: YimiaoVaccine, locale: string): string {
  if (locale.startsWith("en")) return v.notesEn || "";
  return v.notesZh || "";
}

/** 按月龄标签 / 月数或疫苗名称过滤；空查询返回全表。 */
export function searchYimiao(query: string): YimiaoAge[] {
  const q = query.trim().toLowerCase();
  if (!q) return YIMIAO_AGES;
  return YIMIAO_AGES.map((age) => {
    const ageHit = [age.labelZh, age.labelTw, age.labelEn, String(age.ageMonths), age.id]
      .join(" ")
      .toLowerCase()
      .includes(q);
    const vaccines = age.vaccines.filter((v) => {
      const hay = [v.id, v.nameZh, v.nameTw, v.nameEn, v.dose, v.notesZh || "", v.notesEn || ""]
        .join(" ")
        .toLowerCase();
      return hay.includes(q);
    });
    if (ageHit) return age;
    if (vaccines.length) return { ...age, vaccines };
    return null;
  }).filter((age): age is YimiaoAge => age !== null);
}

// 날짜: 모두 한국 시간 기준 문자열 (YYYY-MM-DD, YYYY-MM)

export const kstToday = (now = Date.now()) => new Date(now + 9 * 3600 * 1000).toISOString().slice(0, 10);

// ---------- 한 달 시작일 (가족 공용 설정, 2026-12-16) ----------
// start: 한 달이 시작하는 날 (1~28). 1이면 지금까지처럼 1일~말일.
// label: 시작일이 1이 아닐 때 기간 이름 — 'end' = 끝나는 달 이름(12/25~1/24 = 1월, 월급으로 사는 달) / 'start' = 시작하는 달 이름(= 12월)
// 한 가계부(설치본) = 한 설정이라, 서버는 요청마다·화면은 boot 때 setMonthCfg로 맞춘다.
export interface MonthCfg {
  start: number;
  label: 'end' | 'start';
}
let CFG: MonthCfg = { start: 1, label: 'end' };
export function normMonthCfg(c?: { start?: unknown; label?: unknown } | null): MonthCfg {
  const s = Math.round(Number(c?.start));
  return { start: Number.isInteger(s) && s >= 1 && s <= 28 ? s : 1, label: c?.label === 'start' ? 'start' : 'end' };
}
export function setMonthCfg(c?: { start?: unknown; label?: unknown } | null) {
  CFG = normMonthCfg(c);
}
export const monthCfg = (): MonthCfg => CFG;

/** 달력 달 (고정지출 날짜·대출 상환표·카드 청구처럼 달력을 따르는 것) */
export const calMonthOf = (date: string) => date.slice(0, 7);

/** 가계부 달: 이 날짜가 속한 '한 달' (시작일 설정을 따름) */
export function monthOf(date: string): string {
  const ym = date.slice(0, 7);
  if (CFG.start === 1) return ym;
  const startedIn = Number(date.slice(8, 10)) >= CFG.start ? ym : addMonths(ym, -1);
  return CFG.label === 'end' ? addMonths(startedIn, 1) : startedIn;
}

/** 가계부 달의 첫날·마지막 날 */
export function monthRange(month: string): { from: string; to: string } {
  if (CFG.start === 1) return { from: `${month}-01`, to: `${month}-${String(lastDay(month)).padStart(2, '0')}` };
  const s = CFG.label === 'end' ? addMonths(month, -1) : month;
  const p = (n: number) => String(n).padStart(2, '0');
  return { from: `${s}-${p(CFG.start)}`, to: `${addMonths(s, 1)}-${p(CFG.start - 1)}` };
}
export const inMonth = (date: string, month: string) => {
  const r = monthRange(month);
  return date >= r.from && date <= r.to;
};
/** 가계부 한 해 = 그해 1월 ~ 12월 (가계부 달 기준) */
export const yearRange = (year: string | number) => ({ from: monthRange(`${year}-01`).from, to: monthRange(`${year}-12`).to });

/** 날짜 더하기 (YYYY-MM-DD) */
export function addDays(date: string, n: number): string {
  const d = new Date(date + 'T00:00:00Z');
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}
const dayDiff = (a: string, b: string) => Math.round((Date.parse(b + 'T00:00:00Z') - Date.parse(a + 'T00:00:00Z')) / 86400000);
/** 가계부 달 안에서 며칠째인지 (첫날 = 1) */
export const dayOfMonth = (date: string) => dayDiff(monthRange(monthOf(date)).from, date) + 1;
/** 가계부 달의 날 수 */
export const daysOfMonth = (month: string) => {
  const r = monthRange(month);
  return dayDiff(r.from, r.to) + 1;
};
/** 기간 글: '11/25 ~ 12/24' */
export function rangeText(month: string): string {
  const r = monthRange(month);
  const md = (d: string) => `${Number(d.slice(5, 7))}/${Number(d.slice(8, 10))}`;
  return `${md(r.from)} ~ ${md(r.to)}`;
}
export const isDate = (s: unknown): s is string => typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s) && !isNaN(Date.parse(s + 'T00:00:00Z'));
export const isMonth = (s: unknown): s is string => typeof s === 'string' && /^\d{4}-(0[1-9]|1[0-2])$/.test(s);

export function addMonths(month: string, n: number): string {
  const [y, m] = month.split('-').map(Number);
  const t = y * 12 + (m - 1) + n;
  return `${Math.floor(t / 12)}-${String((t % 12) + 1).padStart(2, '0')}`;
}
export const nextMonth = (m: string) => addMonths(m, 1);
export const prevMonth = (m: string) => addMonths(m, -1);

export function lastDay(month: string): number {
  const [y, m] = month.split('-').map(Number);
  return new Date(Date.UTC(y, m, 0)).getUTCDate();
}

/** 그 달의 n일 (말일보다 크면 말일) */
export function dayInMonth(month: string, day: number): string {
  return `${month}-${String(Math.min(Math.max(1, day), lastDay(month))).padStart(2, '0')}`;
}

const WD = ['일', '월', '화', '수', '목', '금', '토'];
export function shortDate(date: string): string {
  const d = new Date(date + 'T00:00:00Z');
  return `${d.getUTCMonth() + 1}/${d.getUTCDate()}(${WD[d.getUTCDay()]})`;
}
/** 노션과 같은 주차: 한 달 첫날부터 7일씩 — 1~7일째 1주차, 8~14일째 2주차 … 29일째~마지막 날 5주차 (시작일 1이면 1~7일 1주차) */
export const weekNo = (date: string) => Math.min(5, Math.ceil(dayOfMonth(date) / 7));
export function weekRange(month: string, w: number): { from: string; to: string } {
  const r = monthRange(month);
  const from = addDays(r.from, (w - 1) * 7);
  const end = addDays(r.from, w * 7 - 1);
  return { from, to: w >= 5 || end > r.to ? r.to : end };
}
export const monthLabel = (m: string) => `${m.slice(0, 4)}년 ${Number(m.slice(5))}월`;

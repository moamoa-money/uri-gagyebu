import type { Account, Category, Group, Recurring, Tx, User } from '../shared/types';

export interface Boot {
  user: User;
  users: User[];
  household: string;
  today: string;
  categories: Category[];
  accounts: Account[];
  recurring: Recurring[];
  groups: { key: Group; name: string; icon: string }[];
  accountKinds: string[];
  balanceAccounts: string[] | null;
  featureLoan: boolean;
  nospendCal?: boolean;
  theme?: string;
  lookStyle?: 'flat' | 'soft'; // 화면 모양
  coverVer?: string | null;
  stickerVer?: string | null;
  homeId?: string | null;
  monthCfg?: { start: number; label: 'end' | 'start' }; // 한 달 시작일 (가족 공용)
  installedOn?: string | null; // 가계부를 처음 시작한 날(KST) — 이보다 오래된 업데이트 소식은 안 띄움
}
export type AccountWithBalance = Account & { balance: number };
export interface TxList {
  rows: Tx[];
  total: number;
  count: number;
  more?: boolean;
}
export type Toast = (msg: string) => void;

// 거래 화면 위 잔액 칸에 보일 통장: 고른 적 없으면 생활 통장(은행·카드·적금·목돈·현금)
export const DAILY_KINDS = ['은행', '카드', '적금', '목돈', '현금'];
export const isPinned = (boot: Boot, a: { id: string; kind: string }) => (boot.balanceAccounts ? boot.balanceAccounts.includes(a.id) : DAILY_KINDS.includes(a.kind));

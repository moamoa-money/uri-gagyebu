// 엑셀로 받기: 고른 해의 거래 전부를 .xlsx 한 파일로 (받아 두면 마음 편하게)
import { useState } from 'react';
import type { Tx } from '../shared/types';
import { api } from './api';
import type { Boot, Toast, TxList } from './data';
import { makeXlsx } from './xlsx';

export function ExportYear({ boot, onError, toast }: { boot: Boot; onError: (e: unknown) => void; toast: Toast }) {
  const thisYear = Number(boot.today.slice(0, 4));
  const years = [thisYear, thisYear - 1, thisYear - 2];
  const [year, setYear] = useState(thisYear);
  const [busy, setBusy] = useState(false);

  async function download() {
    setBusy(true);
    try {
      const list = await api<TxList>(`/tx?from=${year}-01-01&to=${year}-12-31`);
      if (list.rows.length === 0) {
        toast(`${year}년 거래가 없어요`);
        return;
      }
      if (list.more) toast('거래가 너무 많아 일부만 담겼어요');
      const cat = (id: string | null) => boot.categories.find((c) => c.id === id);
      const grpName = (g: string | undefined) => boot.groups.find((x) => x.key === g)?.name ?? '';
      const acc = (id: string | null) => boot.accounts.find((a) => a.id === id)?.name ?? '';
      const kind = (t: Tx) => {
        const c = cat(t.categoryId);
        if (t.parentId) return `${grpName(c?.grp)} · 차감`;
        if (c) return grpName(c.grp);
        if (t.fromAccount && t.toAccount) return '이체';
        if (t.oneSide) return t.fromAccount ? (boot.accounts.find((a) => a.id === t.fromAccount)?.kind === '카드' ? '가계부 제외' : '출금만') : '입금만';
        return '미분류';
      };
      const rows = [...list.rows].sort((a, b) => a.date.localeCompare(b.date));
      const sheet = {
        name: `${year}년 거래`,
        widths: [12, 14, 14, 34, 14, 14, 13, 28, 8, 10],
        rows: [
          ['날짜', '대분류', '카테고리', '내역', '결제·출금', '입금', '금액', '메모', '불필요', '적은 사람'],
          ...rows.map((t) => [
            t.date,
            kind(t),
            cat(t.categoryId)?.name ?? '',
            t.parentId && t.parentTitle ? `${t.title} (${t.parentDate ? Number(t.parentDate.slice(5, 7)) + '/' + Number(t.parentDate.slice(8)) + ' ' : ''}${t.parentTitle} 차감)` : t.title,
            acc(t.fromAccount),
            acc(t.toAccount),
            t.amount,
            t.memo,
            t.unnecessary ? '불필요' : '',
            t.createdBy ?? '',
          ]),
        ],
      };
      const blob = makeXlsx([sheet]);
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = `${boot.household} ${year}년 거래.xlsx`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(a.href), 10_000);
      toast(`${year}년 거래 ${rows.length}건을 받았어요`);
    } catch (e) {
      onError(e);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="card col">
      <h3>엑셀로 받기</h3>
      <details className="muted small" style={{ margin: '0 0 10px' }}>
        <summary>엑셀로 받기란?</summary>
        고른 해의 거래 전부를 엑셀 파일 하나로 내려받기. 날짜·대분류·카테고리·내역·통장·금액·메모. 차감은 마이너스 금액. 보관용.
      </details>
      <div className="row">
        <select className="text" value={year} onChange={(e) => setYear(Number(e.target.value))}>
          {years.map((y) => (
            <option key={y} value={y}>
              {y}년
            </option>
          ))}
        </select>
        <button className="btn main" disabled={busy} onClick={download}>
          {busy ? '만드는 중…' : '엑셀로 받기'}
        </button>
      </div>
    </div>
  );
}

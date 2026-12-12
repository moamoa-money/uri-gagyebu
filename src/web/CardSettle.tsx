// 카드값 정리: 신용카드를 체크카드처럼 쓰는 집 — 말일에 그달 카드 사용을 확인하고, 가계부 돈으로 낼 만큼 공과금에서 카드로 옮김.
// 용돈·나눠 낸 몫은 지우지 않고 카테고리만 비워 두면(출금만) 카드 사용 합계가 카드 앱 이용 내역과 늘 같고, 여기서 '가계부 외 지출'로 따로 보임.
import { useCallback, useEffect, useState } from 'react';
import { parseAmount, won } from '../shared/rules';
import type { Tx } from '../shared/types';
import { api } from './api';
import type { AccountWithBalance, Boot, Toast, TxList } from './data';

const lastDay = (m: string) => new Date(Number(m.slice(0, 4)), Number(m.slice(5, 7)), 0).getDate();
const addMonth = (m: string, k: number) => {
  const d = new Date(Number(m.slice(0, 4)), Number(m.slice(5, 7)) - 1 + k, 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
};

export function CardSettle({ boot, card, accounts, onError, toast, onMoved }: { boot: Boot; card: AccountWithBalance; accounts: AccountWithBalance[]; onError: (e: unknown) => void; toast: Toast; onMoved: () => void }) {
  const [month, setMonth] = useState(boot.today.slice(0, 7));
  const [rows, setRows] = useState<Tx[] | null>(null);
  const [appText, setAppText] = useState('');
  const [showDays, setShowDays] = useState(false);
  const banks = accounts.filter((a) => !a.hidden && a.id !== card.id && a.kind !== '카드' && a.kind !== '대출');
  const [from, setFrom] = useState(() => banks.find((a) => a.name.includes('공과금'))?.id ?? banks[0]?.id ?? '');
  const [busy, setBusy] = useState(false);

  const load = useCallback(() => {
    api<TxList>(`/tx?account=${card.id}&from=${month}-01&to=${month}-${lastDay(month)}`)
      .then((l) => setRows(l.rows))
      .catch(onError);
  }, [card.id, month, onError]);
  useEffect(load, [load]);

  if (!rows) return null;
  const outs = rows.filter((t) => t.fromAccount === card.id);
  const used = outs.reduce((n, t) => n + t.amount, 0);
  // 가계부 외 지출: 카드에서 나갔지만 카테고리를 비운 것 (용돈으로 갚을 것·동생 몫·실비 몫)
  const outside = outs.filter((t) => !t.categoryId && !t.toAccount);
  const outsideSum = outside.reduce((n, t) => n + t.amount, 0);
  // 가계부 외 지출 몫으로 카드에 들어온 돈 (입금만: 개인 용돈 통장, 동생이 보낸 돈)
  const outsideIn = rows.filter((t) => t.toAccount === card.id && !t.fromAccount && !t.parentId).reduce((n, t) => n + t.amount, 0);
  // 차감으로 카드에 들어온 돈 (예: 아웃백 중 용돈에서 낸 몫). 잔액에 이미 반영돼 갚을 돈을 줄여 줌
  const cutIn = rows.filter((t) => t.parentId && t.toAccount === card.id);
  const cutInSum = cutIn.reduce((n, t) => n + Math.abs(t.amount), 0);
  // 이미 다른 통장에서 카드로 옮긴 돈
  const moved = rows.filter((t) => t.toAccount === card.id && t.fromAccount).reduce((n, t) => n + t.amount, 0);
  const owe = Math.max(0, -card.balance); // 지금 카드에 남은 갚을 돈 (모든 달 합)
  const outsideLeft = Math.max(0, outsideSum - outsideIn);
  const toMove = Math.max(0, owe - outsideLeft);
  const appSum = parseAmount(appText);
  const diff = appSum === null ? null : appSum - used;
  const m = Number(month.slice(5));
  const isNow = month === boot.today.slice(0, 7);

  // 날짜별 합계 (카드 앱과 하루씩 맞춰 볼 때)
  const byDay = new Map<string, number>();
  for (const t of outs) byDay.set(t.date, (byDay.get(t.date) ?? 0) + t.amount);

  async function moveNow() {
    if (!from || toMove <= 0) return;
    if (!confirm(`${accounts.find((a) => a.id === from)?.name}에서 ${card.name}로 ${won(toMove)}원을 옮긴 것으로 적을까요?`)) return;
    setBusy(true);
    try {
      await api('/tx', { date: boot.today, title: `${m}월 카드값`, amount: toMove, categoryId: null, fromAccount: from, toAccount: card.id, memo: '' });
      toast(`${m}월 카드값 ${won(toMove)}원을 옮겼어요`);
      onMoved();
      load();
    } catch (e) {
      onError(e);
    }
    setBusy(false);
  }

  return (
    <div className="card settle">
      <div className="settle-head">
        <b>
          {card.name} {m}월 카드값 정리
        </b>
        <span className="spacer" />
        <button className="btn sm" onClick={() => setMonth(addMonth(month, -1))} aria-label="지난달">
          ◀
        </button>
        <button className="btn sm" onClick={() => setMonth(addMonth(month, 1))} aria-label="다음 달" disabled={isNow}>
          ▶
        </button>
      </div>

      <table className="settle-table">
        <tbody>
          <tr>
            <td>{m}월 카드 쓴 돈</td>
            <td className="r">
              <b>{won(used)}</b>
            </td>
            <td className="settle-check">
              <input className="text" style={{ textAlign: "right" }} inputMode="numeric" placeholder="카드 앱 이용 내역 합계" value={appText} onChange={(e) => setAppText(e.target.value)} />
              {diff !== null && (diff === 0 ? <span className="good">✓ 같아요</span> : <span className="bad">{diff > 0 ? `카드 앱이 ${won(diff)}원 많아요` : `가계부가 ${won(-diff)}원 많아요`}</span>)}
            </td>
          </tr>
          <tr>
            <td>가계부 외 지출</td>
            <td className="r">{won(outsideSum)}</td>
            <td className="muted small">{outsideIn > 0 ? `이 중 ${won(outsideIn)}원은 이미 들어왔어요` : ''}</td>
          </tr>
          {outside.length > 0 && (
            <tr>
              <td colSpan={3} className="settle-out">
                {outside.map((t) => (
                  <div key={t.id}>
                    {Number(t.date.slice(5, 7))}/{Number(t.date.slice(8))} {t.title} <span className="muted">{won(t.amount)}</span>
                  </div>
                ))}
              </td>
            </tr>
          )}
          {cutIn.length > 0 && (
            <>
              <tr>
                <td>차감으로 카드에 들어온 돈</td>
                <td className="r">{won(cutInSum)}</td>
                <td />
              </tr>
              <tr>
                <td colSpan={3} className="settle-out">
                  {cutIn.map((t) => (
                    <div key={t.id}>
                      {Number(t.date.slice(5, 7))}/{Number(t.date.slice(8))} {t.title} <span className="muted">{won(Math.abs(t.amount))}{(() => { const p = rows.find((x) => x.id === t.parentId); return p ? ` · ${p.title} 차감` : ''; })()}</span>
                    </div>
                  ))}
                </td>
              </tr>
            </>
          )}
          {moved > 0 && (
            <tr>
              <td>이번 달 이미 옮긴 돈</td>
              <td className="r">{won(moved)}</td>
              <td />
            </tr>
          )}
          {isNow && (
            <tr className="settle-total">
              <td>
                <select className="text" value={from} onChange={(e) => setFrom(e.target.value)}>
                  {banks.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.name}
                    </option>
                  ))}
                </select>
                에서 옮길 돈
              </td>
              <td className="r">
                <b>{won(toMove)}</b>
              </td>
              <td>
                {toMove > 0 ? (
                  <button className="btn main" disabled={busy} onClick={moveNow}>
                    옮기기
                  </button>
                ) : (
                  <span className="good">다 옮겼어요</span>
                )}
              </td>
            </tr>
          )}
        </tbody>
      </table>

      {diff !== null && diff !== 0 && (
        <div className="settle-days">
          <button className="btn sm" onClick={() => setShowDays(!showDays)}>
            {showDays ? '▼' : '▶'} 날짜별 합계
          </button>
          {showDays && (
            <div className="settle-daylist">
              {[...byDay.entries()].sort().map(([d, n]) => (
                <span key={d}>
                  {Number(d.slice(5, 7))}/{Number(d.slice(8))} <b>{won(n)}</b>
                </span>
              ))}
            </div>
          )}
        </div>
      )}

      <details className="help">
        <summary>가계부 외 지출이란?</summary>
        <p>카드로 긁었지만 집안 돈으로 내지 않는 지출이에요. 전부 제외는 거래 화면에서 체크하고 [가계부에서 제외], 일부만 제외는 거래 창의 '가계부 제외' 칸에 금액을 넣어요. 카테고리만 빠지고, 카드 기록과 금액은 그대로 남아요. 카테고리가 없으니 지출 합계와 예산에는 잡히지 않아요.</p>
        <p>
          <b>예) 동생과 실리콘 장갑 27,900원을 반씩 나눠 샀을 때</b>
          <br />① 거래를 27,900원으로 적고, '가계부 제외' 칸에 동생 몫 13,950원을 넣어 저장
          <br />② 앱이 내 몫 13,950원(생활필수품)과 동생 몫 13,950원(카테고리 없음)으로 나눠 저장해요
          <br />③ 카드 쓴 돈은 27,900원 그대로라 카드 앱과 맞고, 지출 합계에는 내 몫 13,950원만 잡혀요
          <br />④ 동생 몫 13,950원은 여기 '가계부 외 지출'에 나오고, 공과금에서 옮길 돈에서도 빠져요
        </p>
      </details>
      <details className="help">
        <summary>카드값 정리란?</summary>
        <p>그달 카드 쓴 돈을 카드 앱 이용 내역(그달 1일~말일) 합계와 맞춰 보고, 가계부 외 지출을 뺀 만큼 공과금에서 카드로 옮기기.</p>
      </details>
    </div>
  );
}

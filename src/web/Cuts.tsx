// 차감: 원래 지출 거래에 '돌려받거나 다른 돈으로 메운 몫'을 붙인다 (실비, 더치페이로 받은 돈, 내 용돈으로 낸 몫)
// 원래 거래 금액은 그대로, 차감은 돈이 들어온 날짜·통장으로 기록. 수입 아님, 원래 카테고리 합계에서 빠짐.
import { useCallback, useEffect, useState } from 'react';
import { parseAmount, won } from '../shared/rules';
import type { Tx } from '../shared/types';
import { api } from './api';
import type { Boot, TxList } from './data';
import { DateInput } from './DateInput';

// '○○카드로' / '○○은행으로' (받침 있으면 '으로', 없거나 ㄹ이면 '로')
const ro = (name: string) => {
  const c = name.charCodeAt(name.length - 1) - 0xac00;
  const jong = c >= 0 && c < 11172 ? c % 28 : 0;
  return name + (jong === 0 || jong === 8 ? '로' : '으로');
};

export function Cuts({ boot, tx, onChanged, onError }: { boot: Boot; tx: Tx; onChanged: () => void; onError: (e: unknown) => void }) {
  const [cuts, setCuts] = useState<Tx[] | null>(null);
  const [edit, setEdit] = useState<{ id?: string; date: string; title: string; amount: string; to: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const accounts = boot.accounts.filter((a) => !a.hidden || a.id === edit?.to);
  const accName = (id: string | null) => boot.accounts.find((a) => a.id === id)?.name ?? '';

  const load = useCallback(() => {
    api<TxList>(`/tx?parent=${tx.id}`)
      .then((l) => setCuts([...l.rows].sort((a, b) => a.date.localeCompare(b.date))))
      .catch(onError);
  }, [tx.id, onError]);
  useEffect(load, [load]);

  const sum = (cuts ?? []).reduce((n, c) => n + Math.abs(c.amount), 0);

  async function save() {
    if (!edit) return;
    setBusy(true);
    try {
      await api('/tx/cut', { id: edit.id, parentId: tx.id, date: edit.date, title: edit.title, amount: parseAmount(edit.amount) ?? 0, toAccount: edit.to });
      setEdit(null);
      load();
      onChanged();
    } catch (e) {
      onError(e);
    }
    setBusy(false);
  }

  async function remove(c: Tx) {
    if (!confirm(`${c.date.slice(5).replace('-', '/')} ${c.title} 차감 ${won(Math.abs(c.amount))}원을 지울까요?`)) return;
    try {
      await api(`/tx/${c.id}/delete`, {});
      load();
      onChanged();
    } catch (e) {
      onError(e);
    }
  }

  return (
    <div className="cuts">
      <h4>차감</h4>
      {(cuts ?? []).map((c) => (
        <div key={c.id} className="cut-item">
          <a className="click" title="눌러서 고치기" onClick={() => setEdit({ id: c.id, date: c.date, title: c.title, amount: won(Math.abs(c.amount)), to: c.toAccount ?? '' })}>
            {c.date.slice(5).replace('-', '/')} {c.title} · {ro(accName(c.toAccount))}
          </a>
          <span>
            <b className="cutamt">{won(Math.abs(c.amount))}</b>
            <button className="x" title="지우기" onClick={() => remove(c)}>
              ×
            </button>
          </span>
        </div>
      ))}
      {sum > 0 && (
        <div className="cut-sum">
          {won(tx.amount)} − 차감 {won(sum)} = 실제 부담 <b>{won(tx.amount - sum)}원</b>
        </div>
      )}
      {edit ? (
        <div className="cut-form">
          <div className="vform">
            <label>날짜</label>
            <DateInput value={edit.date} onChange={(d) => setEdit({ ...edit, date: d })} />
            <label>내역</label>
            <input className="text" placeholder="예: 실비, 동생 몫, 용돈에서" value={edit.title} onChange={(e) => setEdit({ ...edit, title: e.target.value })} />
            <label>금액</label>
            <div className="row">
              <input
                className="text money"
                inputMode="numeric"
                placeholder="0"
                value={edit.amount}
                onChange={(e) => {
                  const n = parseAmount(e.target.value);
                  setEdit({ ...edit, amount: n === null ? '' : won(n) });
                }}
              />
              <span>원</span>
            </div>
            <label>들어온 통장</label>
            <select className="text" value={edit.to} onChange={(e) => setEdit({ ...edit, to: e.target.value })}>
              <option value="">골라 주세요</option>
              {accounts.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.name} ({a.kind})
                </option>
              ))}
            </select>
          </div>
          <div className="row pop-actions">
            <span className="spacer" />
            <button className="btn sm" onClick={() => setEdit(null)}>
              취소
            </button>
            <button className="btn sm main" disabled={busy} onClick={save}>
              {edit.id ? '차감 고치기' : '차감 저장'}
            </button>
          </div>
        </div>
      ) : (
        <button className="btn sm" onClick={() => setEdit({ date: boot.today, title: '', amount: '', to: '' })}>
          ＋ 차감 추가
        </button>
      )}
      <details className="help">
        <summary>차감이란?</summary>
        <p>낸 돈 중 돌려받거나 남이 채워 준 몫. 돈이 들어온 날, 들어온 통장으로 적기. 원래 거래 금액은 그대로(카드 앱과 맞음), 이 거래 카테고리 합계·예산에서만 빠짐. 수입 아님.</p>
        <p className="ex">
          예) 밥값 50,000원을 내고 친구가 25,000원을 보냄 → 25,000원 차감, 외식 실제 부담 25,000원
          <br />예) 동생 대신 주문한 80,000원 중 40,000원을 받음 → 40,000원 차감
          <br />예) 병원비 50,000원 중 실비 40,000원 → 40,000원 차감
          <br />예) 남의 물건을 통째로 대신 샀으면 → 받은 날 금액 전체 차감
        </p>
      </details>
    </div>
  );
}

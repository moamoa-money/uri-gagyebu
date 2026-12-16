// 거래: 검색 · 기간 · 계좌 · 대분류 · 카테고리로 바로 걸러 보기 + 입력(세로 칸)
import { Fragment, useCallback, useEffect, useMemo, useState } from 'react';
import { addMonths, monthCfg, monthOf, monthRange, shortDate, weekNo, weekRange, yearRange } from '../shared/dates';
import { POCKET_KINDS, won } from '../shared/rules';
import type { Tx } from '../shared/types';
import { api } from './api';
import { Icon } from './Icon';
import { isPinned, type AccountWithBalance, type Boot, type Toast, type TxList } from './data';
import { TxForm } from './TxForm';
import { TxRow } from './TxRow';
import { BatchFixed } from './BatchFixed';
import { CardSettle } from './CardSettle';
import { DateInput } from './DateInput';

type Period = 'week' | 'lastweek' | 'month' | 'last' | 'year' | 'all' | 'custom';

export function Transactions({ boot, onError, toast, initial }: { boot: Boot; onError: (e: unknown) => void; toast: Toast; initial?: { account?: string; category?: string; month?: string; grp?: string; day?: string } }) {
  const thisMonth = monthOf(boot.today);
  const [period, setPeriod] = useState<Period>(initial?.month || initial?.day ? 'custom' : 'month');
  // 한 달 = 시작일 설정을 따름 (1일 시작이면 1일~말일)
  const [from, setFrom] = useState(initial?.day ?? monthRange(initial?.month ?? thisMonth).from);
  const [to, setTo] = useState(initial?.day ?? monthRange(initial?.month ?? thisMonth).to);
  const [q, setQ] = useState('');
  const [account, setAccount] = useState(initial?.account ?? '');
  const [grps, setGrps] = useState<string[]>(initial?.grp ? initial.grp.split(',') : []);
  const [category, setCategory] = useState(initial?.category ?? '');
  const [list, setList] = useState<TxList | null>(null);
  const [editing, setEditing] = useState<Tx | null | 'new'>(null);
  // 골라서 합계: 체크한 거래의 금액을 더해 아래에 보여 줌 (용돈으로 막을 카드값 계산 등)
  const [picked, setPicked] = useState<Set<string>>(new Set());
  const togglePick = (id: string) => setPicked((p) => { const n = new Set(p); n.has(id) ? n.delete(id) : n.add(id); return n; });
  const [balances, setBalances] = useState<AccountWithBalance[]>([]);
  // 주별로 묶어 보기: 주차마다 제목 줄(합계)을 넣고, 눌러서 접고 펴기. 기간이 길면 최근 주만 펼쳐 둔다.
  const [byWeek, setByWeek] = useState(() => localStorage.getItem('gb_byweek') !== '0');
  useEffect(() => localStorage.setItem('gb_byweek', byWeek ? '1' : '0'), [byWeek]);
  const [opened, setOpened] = useState<Record<string, boolean>>({});
  // 정렬: 최신순(기본) / 오래된순 — 이 브라우저에 기억
  const [oldFirst, setOldFirst] = useState(() => localStorage.getItem('gb_tx_old_first') === '1');
  useEffect(() => localStorage.setItem('gb_tx_old_first', oldFirst ? '1' : '0'), [oldFirst]);
  const [showMore, setShowMore] = useState(false);

  const range = useMemo(() => {
    const thisWeek = weekNo(boot.today);
    if (period === 'week') return weekRange(thisMonth, thisWeek);
    if (period === 'lastweek') {
      if (thisWeek > 1) return weekRange(thisMonth, thisWeek - 1);
      const pm = addMonths(thisMonth, -1);
      return weekRange(pm, weekNo(monthRange(pm).to));
    }
    if (period === 'month') return monthRange(thisMonth);
    if (period === 'last') return monthRange(addMonths(thisMonth, -1));
    if (period === 'year') return yearRange(thisMonth.slice(0, 4));
    if (period === 'all') return { from: '', to: '' };
    return { from, to };
  }, [period, from, to, thisMonth, boot.today]);

  const load = useCallback(() => {
    const p = new URLSearchParams();
    if (range.from) p.set('from', range.from);
    if (range.to) p.set('to', range.to);
    if (q.trim()) p.set('q', q.trim());
    if (account) p.set('account', account);
    if (grps.length) p.set('grp', grps.join(','));
    if (category) p.set('category', category);
    api<TxList>('/tx?' + p.toString()).then(setList).catch(onError);
    // 통장 잔액은 거래가 바뀔 때마다 같이 새로 받아 온다
    api<AccountWithBalance[]>('/accounts').then(setBalances).catch(onError);
  }, [range, q, account, grps, category, onError]);
  useEffect(() => {
    const t = setTimeout(load, q ? 250 : 0);
    return () => clearTimeout(t);
  }, [load, q]);

  const cat = (id: string | null) => boot.categories.find((c) => c.id === id);
  const accName = (id: string | null) => boot.accounts.find((a) => a.id === id)?.name ?? '';
  const gOrder = (g: string) => boot.groups.findIndex((x) => x.key === g);
  const visibleCats = boot.categories.filter((c) => !c.hidden && grps.includes(c.grp)).sort((a, b) => gOrder(a.grp) - gOrder(b.grp) || a.sort - b.sort);
  const toggleGrp = (k: string) => {
    setGrps((g) => (g.includes(k) ? g.filter((x) => x !== k) : [...g, k]));
    setCategory('');
  };

  const weekKey = (d: string) => `${monthOf(d)}-${weekNo(d)}`;
  // 차감은 원래 거래 바로 밑에 보이므로, 원래 거래가 목록에 있으면 그 주로 센다
  const shownDate = (t: Tx) => (t.parentId && t.parentDate && list?.rows.some((p) => p.id === t.parentId) ? t.parentDate : t.date);
  const weeksIn = (rows: Tx[]) => new Set(rows.map((r) => weekKey(shownDate(r)))).size;
  function weekHead(rows: Tx[], wk: string, isOpen: boolean) {
    const these = rows.filter((r) => weekKey(shownDate(r)) === wk);
    const m = wk.slice(0, 7);
    const w = Number(wk.slice(8));
    const r = weekRange(m, w);
    const sum = (gs: string[]) => these.filter((t) => gs.includes(cat(t.categoryId)?.grp ?? '')).reduce((n, t) => n + t.amount, 0);
    const spend = sum(['var', 'fix', 'spc']);
    const inc = sum(['inc']);
    return (
      <tr key={'w' + wk} className="weekhead" onClick={() => setOpened((o) => ({ ...o, [wk]: !isOpen }))}>
        <td colSpan={9}>
          <span className="caret">{isOpen ? '▾' : '▸'}</span> <b>{Number(m.slice(5))}월 {w}주차</b>
          <span className="muted small"> {monthCfg().start === 1 ? `${Number(r.from.slice(8))}일~${Number(r.to.slice(8))}일` : `${Number(r.from.slice(5, 7))}/${Number(r.from.slice(8))}~${Number(r.to.slice(5, 7))}/${Number(r.to.slice(8))}`} · {these.length}건</span>
          <span className="wsum">
            지출 <b>{won(spend)}</b>
            {inc > 0 && (
              <>
                {' '}· 수입 <b className="good">{won(inc)}</b>
              </>
            )}
          </span>
        </td>
      </tr>
    );
  }

  // 체크한 지출을 가계부 외 지출(카테고리 없는 출금만)으로: 용돈으로 갚을 것·남의 몫. 카드에서 나간 금액은 그대로라 카드 앱과 계속 맞음
  async function toOutside(rows: Tx[]) {
    const these = rows.filter((t) => t.categoryId && t.fromAccount && !t.toAccount && !t.parentId);
    const sum = these.reduce((n, t) => n + t.amount, 0);
    const list = these.map((t) => `· ${t.title} ${won(t.amount)}원`).join('\n');
    if (!confirm(`이 ${these.length}건(${won(sum)}원)을 가계부에서 제외할까요? (가계부 외 지출)\n카테고리만 빠지고, 카드·통장 기록과 금액은 그대로예요.\n\n${list}`)) return;
    try {
      for (const t of these) await api('/tx', { ...t, categoryId: null, toAccount: null });
      toast(`${these.length}건을 가계부에서 제외했어요`);
      setPicked(new Set());
      load();
    } catch (e) {
      onError(e);
    }
  }

  async function openTx(t: Tx) {
    if (!t.parentId) return setEditing(t);
    const p = list?.rows.find((x) => x.id === t.parentId);
    if (p) return setEditing(p);
    try {
      setEditing(await api<Tx>(`/tx/${t.parentId}`));
    } catch (e) {
      onError(e);
    }
  }

  async function remove(t: Tx) {
    const cuts = (list?.rows ?? []).filter((x) => x.parentId === t.id);
    if (!confirm(`${shortDate(t.date)} ${t.title} ${won(t.amount)}원을 지울까요?${cuts.length ? `\n붙어 있는 차감 ${cuts.length}건도 함께 지워져요.` : ''}`)) return;
    try {
      await api(`/tx/${t.id}/delete`, {});
      toast('지웠어요');
      setEditing(null);
      load();
    } catch (e) {
      onError(e);
    }
  }

  const shownAccounts = (balances.length ? balances : boot.accounts.map((a) => ({ ...a, balance: a.startBalance }))).filter((a) => !a.hidden);
  const isPicked = (a: AccountWithBalance) => isPinned(boot, a);
  const mainAcc = shownAccounts.filter(isPicked);
  const moreAcc = shownAccounts.filter((a) => !isPicked(a));
  const balCard = (a: AccountWithBalance) => (
    <button key={a.id} className={`bal ${account === a.id ? 'on' : ''}`} onClick={() => setAccount(account === a.id ? '' : a.id)} title="누르면 이 통장 거래만 보여요">
      <small>
        {a.name} <span className="kind">{a.kind}</span>
      </small>
      <b className={a.balance < 0 ? 'neg' : ''}>{won(a.balance)}<span className="tile-unit"> 원</span></b>
    </button>
  );
  return (
    <div className="split">
      <div className="main-col">
        <div className="card balcard">
          <div className="row" style={{ marginBottom: 8 }}>
            <h3 style={{ margin: 0 }}>통장 잔액</h3>
            <span className="muted small">지금 잔액 · 칸을 누르면 그 통장 거래만 아래에 보여요</span>
            <span className="spacer" />
            {moreAcc.length > 0 && (
              <button className="btn sm" onClick={() => setShowMore((v) => !v)}>
                {showMore ? '접기' : `나머지 ${moreAcc.length}개 더 보기`}
              </button>
            )}
          </div>
          <div className="balgrid">
            {mainAcc.map(balCard)}
            {showMore && moreAcc.map(balCard)}
            {mainAcc.length === 0 && !showMore && <span className="muted small">보일 통장이 없어요. 통장·투자 화면에서 통장을 고칠 때 [거래 화면에 보이기]를 켜 주세요.</span>}
          </div>
        </div>
        {(() => {
          // 신용카드 칸을 누르면 그 카드의 카드값 정산을 바로 보여 줌
          const c = balances.find((a) => a.id === account && a.kind === '카드');
          return c ? <CardSettle key={c.id} boot={boot} card={c} accounts={balances} onError={onError} toast={toast} onMoved={load} /> : null;
        })()}
        <BatchFixed boot={boot} onError={onError} toast={toast} onSaved={load} />
        <div className="card">
          <input className="text search" placeholder="검색 (예: 쿠팡, 병원, 캡슐) — 기간을 '전체'로 하면 지난 해까지" value={q} onChange={(e) => setQ(e.target.value)} />
          <div className="filter">
            <span className="flabel">기간</span>
            {(
              [
                ['week', '이번 주'],
                ['lastweek', '지난주'],
                ['month', '이번 달'],
                ['last', '지난달'],
                ['year', '올해'],
                ['all', '전체'],
                ['custom', '기간 정하기'],
              ] as const
            ).map(([k, n]) => (
              <button key={k} className={`chip ${period === k ? 'on' : ''}`} onClick={() => setPeriod(k)}>
                {n}
              </button>
            ))}
            {period === 'custom' && (
              <>
                <DateInput className="text sm" value={from} onChange={setFrom} /> 부터
                <DateInput className="text sm" value={to} onChange={setTo} /> 까지
              </>
            )}
            {monthCfg().start !== 1 && (period === 'month' || period === 'last' || period === 'year') && (
              <span className="period-range">
                {period === 'year'
                  ? `${thisMonth.slice(0, 4)}년 · ${shortDate(range.from)} ~ ${shortDate(range.to)}`
                  : `${Number((period === 'month' ? thisMonth : addMonths(thisMonth, -1)).slice(5))}월 · ${shortDate(range.from)} ~ ${shortDate(range.to)}`}
              </span>
            )}
            <span className="spacer" />
            <label className="check small">
              <input type="checkbox" checked={byWeek} onChange={(e) => setByWeek(e.target.checked)} /> 주별로 묶어 보기
            </label>
          </div>
          {account && (
            <div className="filter">
              <span className="flabel">통장·카드</span>
              <button className="chip on" onClick={() => setAccount('')}>
                {accName(account)} ✕
              </button>
              <span className="muted small">위 잔액 칸을 다시 누르거나 ✕를 누르면 전체로 돌아가요</span>
            </div>
          )}
          <div className="filter">
            <span className="flabel">대분류</span>
            <button className={`chip ${grps.length === 0 ? 'on' : ''}`} onClick={() => (setGrps([]), setCategory(''))}>
              전체
            </button>
            {[...boot.groups.map((g) => [g.key, g.name]), ['transfer', '이체'], ['unc', '미분류']].map(([k, n]) => (
              <button key={k} className={`chip ${grps.includes(k) ? 'on' : ''}`} onClick={() => toggleGrp(k)}>
                {grps.includes(k) ? '✓ ' : ''}
                {n}
              </button>
            ))}
            <span className="muted small">여러 개 골라 볼 수 있어요</span>
          </div>
          {visibleCats.length > 0 && (
            <div className="filter">
              <span className="flabel">카테고리</span>
              <button className={`chip ${category === '' ? 'on' : ''}`} onClick={() => setCategory('')}>
                전체
              </button>
              {visibleCats.map((c) => (
                <button key={c.id} className={`chip ${category === c.id ? 'on' : ''}`} onClick={() => setCategory(c.id)}>
                  <Icon name={c.icon} size={14} /> {c.name}
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="card">
          <div className="row" style={{ marginBottom: 8 }}>
            <b>{list ? `${list.count}건` : '불러오는 중…'}</b>
            {list?.more && <span className="tag bad">거래가 너무 많아 최근 {list.count}건만 보여요 — 기간을 좁혀 주세요</span>}
            {list &&
              (account ? (
                <span className="muted">
                  이 통장·카드 입금 − 결제·출금 <b className="ink">{won(list.total)}원</b>
                </span>
              ) : (
                <span className="muted">
                  {(() => {
                    // 저축·투자 통장끼리 옮긴 돈은 빼고 센다 (홈·결산과 같은 규칙)
                    const pocket = new Set(boot.accounts.filter((x) => POCKET_KINDS.includes(x.kind)).map((x) => x.id));
                    const sum = (gs: string[]) =>
                      list.rows
                        .filter((t) => gs.includes(cat(t.categoryId)?.grp ?? 'transfer'))
                        .filter((t) => !(['sav', 'inv'].includes(cat(t.categoryId)?.grp ?? '') && t.fromAccount && pocket.has(t.fromAccount)))
                        .reduce((n, t) => n + t.amount, 0);
                    return (
                      <>
                        수입 <b className="good">{won(sum(['inc']))}</b> · 지출 <b className="ink">{won(sum(['var', 'fix', 'spc']))}</b> · 저축·투자 <b className="ink">{won(sum(['sav', 'inv']))}</b>
                      </>
                    );
                  })()}
                </span>
              ))}

          </div>
          <div className="tablewrap">
          <table className="list tx">
            <thead>
              <tr>
                <th className="pick" title="체크하면 아래에 합계가 나와요">합계</th>
                <th>
                  <button className="sortbtn" title="정렬 바꾸기" onClick={() => setOldFirst(!oldFirst)}>
                    날짜 {oldFirst ? '↑ 오래된순' : '↓ 최신순'}
                  </button>
                </th>
                <th>카테고리</th>
                <th className="desc">내역</th>
                <th>결제·출금</th>
                <th>입금</th>
                <th className="r">금액</th>
                <th>메모</th>
                <th>적은 사람</th>
              </tr>
            </thead>
            <tbody>
              <TxRow boot={boot} onError={onError} onSaved={() => (toast('추가했어요'), load())} />
              {list && (() => {
                // 차감은 원래 거래 바로 밑에 붙여 보여 준다 (원래 거래가 이 목록에 없으면 따로 한 줄)
                const ids = new Set(list.rows.map((t) => t.id));
                const kids = new Map<string, Tx[]>();
                for (const t of list.rows) if (t.parentId && ids.has(t.parentId)) kids.set(t.parentId, [...(kids.get(t.parentId) ?? []), t]);
                const ordered: Tx[] = [];
                for (const t of oldFirst ? [...list.rows].reverse() : list.rows) {
                  if (t.parentId && ids.has(t.parentId)) continue;
                  ordered.push(t);
                  for (const k of (kids.get(t.id) ?? []).sort((a, b) => a.date.localeCompare(b.date))) ordered.push(k);
                }
                return ordered;
              })().map((t, i, rows) => {
                const c = cat(t.categoryId);
                const wk = weekKey(shownDate(t));
                const newWeek = byWeek && (i === 0 || weekKey(shownDate(rows[i - 1])) !== wk);
                const firstWeek = weekKey(shownDate(rows[0]));
                const isOpen = !byWeek || (opened[wk] ?? (weeksIn(list.rows) <= 2 || wk === firstWeek));
                const head = newWeek ? weekHead(rows, wk, isOpen) : null;
                if (!isOpen) return head;
                if (t.parentId) {
                  // 차감 줄
                  const inList = rows.some((x) => x.id === t.parentId);
                  const lastKid = inList && rows[i + 1]?.parentId !== t.parentId;
                  const parent = inList ? rows.find((x) => x.id === t.parentId)! : null;
                  const net = parent ? parent.amount + rows.filter((x) => x.parentId === parent.id).reduce((n, x) => n + x.amount, 0) : 0;
                  return (<Fragment key={t.id}>{head}
                    <tr className={`click cut-row ${editing !== 'new' && editing?.id === t.parentId ? 'sel' : ''}`} onClick={() => openTx(t)} title="누르면 원래 거래가 열려요">
                      <td className="pick" onClick={(e) => (e.stopPropagation(), togglePick(t.id))}>
                        <input type="checkbox" checked={picked.has(t.id)} readOnly aria-label="합계에 넣기" />
                      </td>
                      <td>{shortDate(t.date)}</td>
                      <td><span className="tag cut">차감</span></td>
                      <td className="cut-title">↳ {t.title}{!inList && t.parentTitle && <span className="muted small"> · {t.parentDate ? shortDate(t.parentDate) + ' ' : ''}{t.parentTitle}</span>}</td>
                      <td className="muted">—</td>
                      <td className="muted">{accName(t.toAccount) || '—'}</td>
                      <td className="r cutamt">−{won(Math.abs(t.amount))}</td>
                      <td className="muted small">{t.memo}</td>
                      <td className="muted small">{t.createdBy}</td>
                    </tr>
                    {lastKid && parent && (
                      <tr className="cut-net">
                        <td colSpan={6} />
                        <td className="r" colSpan={1}>
                          <span className="muted small">{c?.name ?? ''} 실제 부담</span> <b>{won(net)}</b>
                        </td>
                        <td colSpan={2} />
                      </tr>
                    )}
                  </Fragment>);
                }
                return (<Fragment key={t.id}>{head}
                  <tr key={t.id} className={`click ${editing !== 'new' && editing?.id === t.id ? 'sel' : ''}`} onClick={() => openTx(t)}>
                    <td className="pick" onClick={(e) => (e.stopPropagation(), togglePick(t.id))}>
                      <input type="checkbox" checked={picked.has(t.id)} readOnly aria-label="합계에 넣기" />
                    </td>
                    <td>{shortDate(t.date)}</td>
                    <td>{c ? <span className="withico"><Icon name={c.icon} /> {c.name}</span> : t.fromAccount && t.toAccount ? <span className="tag">이체</span> : t.oneSide ? <span className="tag">{t.fromAccount ? (boot.accounts.find((a) => a.id === t.fromAccount)?.kind === '카드' ? '가계부 제외' : '출금') : '입금'}</span> : <span className="tag bad" title="카테고리가 없어요. 눌러서 카테고리를 골라 주세요">미분류</span>}</td>
                    <td>
                      {t.title}
                      {t.unnecessary && <span className="tag bad">불필요</span>}
                    </td>
                    <td className="muted">{accName(t.fromAccount) || '—'}</td>
                    <td className="muted">{accName(t.toAccount) || '—'}</td>
                    <td className={`r ${c?.grp === 'inc' ? 'good' : ''}`}>{won(t.amount)}</td>
                    <td className="muted small">{t.memo}</td>
                    <td className="muted small">{t.createdBy}</td>
                  </tr>
                </Fragment>);
              })}
              {list && list.rows.length === 0 && (
                <tr>
                  <td colSpan={9} className="muted">
                    거래가 없어요.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
          </div>
        </div>
      </div>

      {picked.size > 0 && (() => {
        const rows = (list?.rows ?? []).filter((t) => picked.has(t.id));
        const total = rows.reduce((n, t) => n + t.amount, 0);
        return (
          <div className="pickbar">
            <span>
              <b>{picked.size}건</b> 체크 · 합계 <b className="pickamt">{won(total)}원</b>
            </span>
            <button className="btn" onClick={() => navigator.clipboard?.writeText(String(total)).then(() => toast('금액을 복사했어요'))}>
              금액 복사
            </button>
            {rows.some((t) => t.categoryId && t.fromAccount && !t.toAccount && !t.parentId) && (
              <button className="btn" onClick={() => toOutside(rows)} title="카테고리만 빼요. 카드·통장 기록과 금액은 그대로">
                가계부에서 제외
              </button>
            )}
            <button className="btn" onClick={() => setPicked(new Set())} title="거래는 그대로, 체크 표시만 풀어요">
              체크 모두 풀기
            </button>
          </div>
        );
      })()}

      {editing && (
        <div className="side-col as-modal" onClick={(e) => e.target === e.currentTarget && setEditing(null)}>
          <div className="card sticky">
            <h3>{editing === 'new' ? '거래 입력' : '거래 고치기'}</h3>
            <TxForm
              key={editing === 'new' ? 'new' : editing.id}
              boot={boot}
              tx={editing === 'new' ? null : editing}
              onError={onError}
              onCancel={() => setEditing(null)}
              onDelete={editing !== 'new' ? () => remove(editing) : undefined}
              onDone={() => {
                toast(editing === 'new' ? '저장했어요' : '고쳤어요');
                if (editing !== 'new') setEditing(null);
                load();
              }}
              onCutsChanged={load}
            />
          </div>
        </div>
      )}
    </div>
  );
}

// 한 달 시작일 고르기 — 설치 첫 화면과 설정 '한 달 시작일' 탭에서 같이 씀
import { addMonths } from '../shared/dates';

const md = (m: string, d: number) => `${Number(m.slice(5, 7))}/${d}`;

/** 고른 시작일로 '이번 달력 달에 시작하는 기간' 예시: 12/25 ~ 1/24 */
function example(today: string, start: number) {
  const s = today.slice(0, 7);
  const e = addMonths(s, 1);
  return { range: `${md(s, start)} ~ ${md(e, start - 1)}`, endName: `${Number(e.slice(5))}월`, startName: `${Number(s.slice(5))}월` };
}

export function MonthStartPicker({ today, start, label, onChange }: { today: string; start: number; label: 'end' | 'start'; onChange: (start: number, label: 'end' | 'start') => void }) {
  const ex = example(today, Math.max(2, start));
  return (
    <div className="ms-pick">
      <div className="ms-row">
        <select className="text sm" value={start} onChange={(e) => onChange(Number(e.target.value), label)}>
          {Array.from({ length: 28 }, (_, i) => i + 1).map((d) => (
            <option key={d} value={d}>
              {d}
            </option>
          ))}
        </select>
        <span>일부터 한 달로 셉니다</span>
      </div>
      <div className="muted small">{start === 1 ? '1일~말일. 월급날이 1일이 아니면 월급날에 맞추면 편해요.' : '1~28일 중에서 고를 수 있어요.'}</div>
      {start !== 1 && (
        <>
          <div className="ms-q">이 기간을 몇 월로 부를까요?</div>
          {(
            [
              ['end', ex.endName, '월급으로 사는 달 이름'],
              ['start', ex.startName, '월급 받은 달 이름'],
            ] as const
          ).map(([k, name, why]) => (
            <button key={k} type="button" className={`ms-opt ${label === k ? 'on' : ''}`} onClick={() => onChange(start, k)}>
              <span className="ms-dot" />
              <b>{name}</b>
              <span className="num">{ex.range}</span>
              <span className="muted small ms-why">{why}</span>
            </button>
          ))}
        </>
      )}
    </div>
  );
}

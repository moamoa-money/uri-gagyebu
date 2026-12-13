// 업데이트 안내 창: 업데이트 뒤 처음 열 때 한 번만. [확인]을 누르면 이 기기에서는 다시 안 뜸.
// 못 본 소식이 여럿이면 최신 것부터 한 창에. 가계부를 설치한 날보다 오래된 소식은 안 보임.
import { useState } from 'react';
import { NEWS, type News } from './news';
import { Icon } from './Icon';

const KEY = 'gb_news_seen';
const seenIds = (): string[] => {
  try {
    return JSON.parse(localStorage.getItem(KEY) ?? '[]') as string[];
  } catch {
    return [];
  }
};

export function UpdateNews({ installedOn, go }: { installedOn: string | null; go: (h: string) => void }) {
  const [items, setItems] = useState<News[]>(() => {
    const seen = new Set(seenIds());
    return NEWS.filter((n) => !seen.has(n.id) && (!installedOn || n.date >= installedOn)).sort((a, b) => b.date.localeCompare(a.date));
  });
  if (items.length === 0) return null;
  const close = () => {
    try {
      localStorage.setItem(KEY, JSON.stringify([...new Set([...seenIds(), ...items.map((n) => n.id)])]));
    } catch {
      /* 저장 못 하면 다음에 또 보일 뿐 */
    }
    setItems([]);
  };
  return (
    <div className="side-col as-modal news-modal">
      <div className="card news-pop">
        <h3 className="withico"><Icon name="star" size={18} /> 새로 바뀐 점</h3>
        <div className="muted small news-sub">이번 업데이트로 달라진 것</div>
        {items.map((n) => (
          <div className="news-item" key={n.id}>
            <div className="muted small">{Number(n.date.slice(5, 7))}월 {Number(n.date.slice(8, 10))}일</div>
            <b>{n.title}</b>
            <p>{n.body}</p>
            {n.link && (
              <a className="click" onClick={() => (close(), go(n.link!.href))}>
                {n.link.text}
              </a>
            )}
          </div>
        ))}
        <div className="news-btns">
          <button className="btn main" onClick={close}>
            확인
          </button>
        </div>
      </div>
    </div>
  );
}

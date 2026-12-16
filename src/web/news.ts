// 업데이트 안내 창에 띄울 소식. 선생님이 알리고 싶다고 한 것만 넣기(작은 수정은 넣지 않음).
// id는 한 번 정하면 바꾸지 말 것 — 기기마다 '본 소식' 기록이 id로 남음. 맨 위가 최신.
export interface News {
  id: string;
  date: string; // YYYY-MM-DD (이 날짜 이후 설치한 가계부에만 보임)
  title: string;
  body: string;
  link?: { href: string; text: string };
}

export const NEWS: News[] = [
  {
    id: '2026-12-16-month-start',
    date: '2026-12-16',
    title: '한 달 시작일 고르기',
    body: "월급날이 25일처럼 1일이 아니면, 설정 › '한 달 시작일'에서 25일~다음 달 24일을 한 달로. 그 기간을 몇 월로 부를지도 고르기. 거래·결산·예산·홈이 모두 그 기간으로 묶임. 1일 그대로 쓰면 바뀌는 것 없음.",
    link: { href: '#/settings?tab=month', text: '한 달 시작일 열기' },
  },
  {
    id: '2026-12-13-quick-excl',
    date: '2026-12-13',
    title: '휴대폰 빠른 입력에서도 가계부 제외',
    body: "변동·고정지출을 고르면 날짜 아래 '가계부 제외' 칸. 제외할 금액만 넣으면 PC와 똑같이 저장.",
    link: { href: '#/quick', text: '빠른 입력 열기' },
  },
];

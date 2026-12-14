-- 설치 마무리 단계 '자동 업데이트 켜기' (2026-12-14)
-- 새 설치는 첫 가족(이름·비밀번호) → 자동 업데이트 켜기까지 마쳐야 가계부로 들어감. 마친 표시 = settings 'upd_ok'
-- 이미 쓰고 있는 가계부(가족이 있는 곳)는 이 버전을 받았다 = 업데이트가 켜져 있다는 뜻이라 '마침'으로 둠. 덧붙이기만
INSERT OR IGNORE INTO settings (key, value)
SELECT 'upd_ok', 'existing' WHERE EXISTS (SELECT 1 FROM users);

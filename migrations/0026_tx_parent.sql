-- 차감: 원래 지출 거래에 붙는 '돌려받거나 다른 돈으로 메운 몫' (예: 의료비 20만 → 실비 5만, 아웃백 → 용돈에서 10만).
-- 저장 모양: parent_id = 원래 거래 id, amount = 차감 금액(양수, 기존 CHECK 그대로), category_id = 원래 거래와 같게, to_account = 돈이 들어온 통장.
-- 앱이 읽을 때(db.ts toTx) 금액을 마이너스로 바꿔 읽음 → 카테고리 합계·예산·결산은 그대로 빠지고, 통장 잔액은 들어온 통장에 더해짐.
-- 덧붙이기만. 기존 거래는 parent_id 가 NULL 이라 그대로.
ALTER TABLE transactions ADD COLUMN parent_id TEXT;
CREATE INDEX IF NOT EXISTS tx_parent ON transactions (parent_id) WHERE parent_id IS NOT NULL;

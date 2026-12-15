# Evidências de Teste — Exclusão de Histórico e Palavras Erradas (SCRUM-103 e SCRUM-119)

Casos `CT-28`, `CT-29` e `CT-70` a `CT-73` validados no ciclo de regressão da Sprint 4 em `09/12/2026` (`PR #41` e `PR #43`).

| História | Casos de Teste | Evidência Automatizada | Status |
| :--- | :--- | :--- | :--- |
| `SCRUM-103` | `CT-28`, `CT-29`, `CT-70` | `backend/tests/integration/test_attempt_history_deletion_routes.py`, `frontend/tests/clear_history_scrum103.test.js` | Aprovado |
| `SCRUM-119` | `CT-71`, `CT-72`, `CT-73` | `backend/tests/unit/test_weak_words_service.py`, `backend/tests/integration/test_weak_words_route.py`, `frontend/tests/weak_words_scrum119.test.js` | Aprovado |

# Evidências de Teste — Regressão de Bugs, Riscos e Driver DA-DES-I2-01 (SCRUM-25, 221, 222, 235 e 236)

Casos `CT-90`, `CT-91`, revalidação de `CT-12` (`DA-DES-I2-01`) e mitigação dos riscos `SCRUM-235` e `SCRUM-236` validados no ciclo de regressão final da Sprint 5 / Release 3 em `22/12/2026` (`PR #50`, `PR #52` e `PR #53`).

| Card / Driver | Casos / Requisito Validado | Evidência Automatizada | Resultado |
| :--- | :--- | :--- | :--- |
| `SCRUM-221` (Bug — Média) | `CT-90`: Contenção de layout e ausência de overflow horizontal no `AnswerInputBox` | `frontend/tests/bugs_221_222_ux_feedback.test.js` (`2/2`) | Aprovado |
| `SCRUM-222` (Bug — Alta) | `CT-91`: Confirmação visual acessível e scroll suave até o `CorrectionFeedbackPanel` | `frontend/tests/bugs_221_222_ux_feedback.test.js` (`3/3`) | Aprovado |
| `DA-DES-I2-01` (`SCRUM-25`) | `CT-12`: Carregamento rápido e baixa latência na reprodução (`p90 < 100 ms` backend; `TTFF p90 < 1500 ms` e `0` buffering nos 5s iniciais) | `backend/tests/integration/test_performance_driver_001.py` (`2/2`), `frontend/tests/performance_driver_001.test.js` (`5/5`) | Aprovado |
| `SCRUM-235` (Risco — Contraste) | Contraste WCAG AAA nos feedbacks visuais de acertos, erros e omissões | `frontend/tests/risk_235_contrast.test.js` | Aprovado |
| `SCRUM-236` (Risco — Buffering) | Redução de atraso de inicialização e buffering redundante no player YouTube | `frontend/tests/risk_236_media_buffering.test.js` | Aprovado |

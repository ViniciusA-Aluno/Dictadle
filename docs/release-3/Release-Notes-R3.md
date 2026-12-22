# Release Notes — Release 3 (Dictadle)

**Versão:** `v3.0.0`  
**Data de entrega:** `22/12/2026`  
**Sprints abrangidas:** Sprint 4 (`01/12 – 10/12/2026`) e Sprint 5 (`15/12 – 22/12/2026`)  
**Responsável (PO / DevOps):** Matheus Victor Feitosa Pereira  
**Equipe Release 3:** Matheus Victor (PO/DevOps), Vitor Emanuel (SM), Vinícius Araújo (QA)

---

## 1. Resumo da Release

A **Release 3 (`v3.0.0`)** consolidou o ecossistema completo de **Analytics, Dashboard Interativo, Catálogo Filtrável e Sistema de Níveis por Checklist Ponderado** do Dictadle. Ao longo das Sprints 4 e 5, foram entregues **100% das 10 User Stories planejadas**, os **3 Drivers Arquiteturais da release** e correções de usabilidade, contraste WCAG AAA e estabilidade de reprodução, mantendo cobertura de testes de **94%** no backend e **575 testes automatizados** passando sem falhas.

---

## 2. Novas Funcionalidades Entregues

### Sprint 4 — Dashboard e Estatísticas do Aluno (`6 USs` • `37 SP`)
- **`SCRUM-95` — Registro Completo de Tentativas:** extensão da tabela `user_attempts` (Alembic `d4e5f6a7b8c9`) e do endpoint `POST /api/challenges/<id>/submit` para persistir `words_total`, `words_correct`, `edit_distance`, `time_spent_seconds` e `replays_used`, mantendo retrocompatibilidade e rejeitando valores negativos com HTTP `400`.
- **`SCRUM-98` — Cálculo de Estatísticas do Usuário:** criação do `AnalyticsService` e do endpoint autenticado `GET /api/dashboard/stats` com acurácia média/máxima, total de palavras, tempo médio, streak diário (UTC), agrupamentos por dificuldade/sotaque e série temporal recente.
- **`SCRUM-99` — Dashboard de Métricas:** substituição dos dados demonstrativos em `StudentDashboard.jsx` por KPIs reais e gráficos responsivos com ApexCharts (`DashboardKpiGrid.jsx`, `DashboardChartsSection.jsx`).
- **`SCRUM-100` — Histórico de Desafios:** endpoint paginado `GET /api/attempts/me` com filtro por dificuldade e isolamento estrito por `user_id`, mais seção responsiva de histórico com ação rápida de "Refazer Desafio".
- **`SCRUM-119` — Mapeamento de Palavras Erradas:** persistência de palavras incorretas/omitidas (`attempt_word_errors`, Alembic `e5f6a7b8c9d0`), endpoint `GET /api/dashboard/weak-words` e card *"Palavras para Revisar"* no Dashboard.
- **`SCRUM-103` — Exclusão de Métricas de Histórico:** soft-delete via `archived_at` (Alembic `f6a7b8c9d0e1`), endpoints `DELETE /api/attempts/me` e `DELETE /api/attempts/<id>` com validação estrita de propriedade JWT e modal acessível de confirmação.

### Sprint 5 — Níveis por Checklist Ponderado, Catálogo e Telemetria Real (`4 USs` • `21 SP`)
- **`SCRUM-215` — Classificação de Nível por Checklist Ponderado (Curadoria Admin e BD):** criação do `DifficultyCalculatorService` (6 critérios objetivos com pesos `+3`/`+2`, pontuação `0–14` → Níveis `1–5` com faixa legada retrocompatível), migração Alembic `a7b8c9d0e1f2` e checklist interativo com prévia em tempo real nos modais administrativos.
- **`SCRUM-105` — Catálogo Interativo de Desafios do Estudante:** evolução de `GET /api/challenges/active` com paginação e status individual do aluno (`best_accuracy`, `is_completed`, `user_attempts_count`) e criação da página `StudentCatalogPage.jsx`.
- **`SCRUM-106` — Filtros Combinados no Catálogo:** filtros combináveis por nível (`1–5`), faixa de dificuldade, sotaque, status (`pending`/`completed`) e busca textual com debounce (`CatalogFilterBar.jsx`).
- **`SCRUM-216` — Telemetria Real e Tags de Nível na Tela de Desafio:** cronômetro automático (`time_spent_seconds`) e contador de replays (`replays_used`) integrados em `ChallengeResolutionPage.jsx`, além de badges traduzidas de Nível `1–5` e tags legíveis do checklist.

---

## 3. Drivers Arquiteturais, Melhorias Técnicas e Correções

- **`SCRUM-19` (`DA-USA-I1-002` — Usabilidade):** sugestões ortográficas inline e iconografia acessível para daltônicos no painel de correção (`CorrectionFeedbackPanel.jsx` / `DiffFeedbackDisplay.jsx`).
- **`SCRUM-26` (`DA-DES-DEV-002` — Desempenho):** telemetria `Server-Timing` no endpoint de submissão, memoização do painel de correção e testes de orçamento de latência/pintura (`< 300ms`) para textos de 50 palavras.
- **`SCRUM-25` (`DA-DES-I2-01` — Desempenho):** resource hints `preconnect`/`dns-prefetch` para CDNs de mídia do YouTube em `index.html`, cabeçalhos `Cache-Control` + `Server-Timing` nos endpoints de playback e instrumentação de `TTFF p90 < 1,5s` e `bufferingEventsFirst5s` (`mediaPerformance.js` / `useYouTubeIframe.js`).
- **Correções e Mitigação de Riscos:** correção de overflow e adição de confirmação visual com scroll suave em `AnswerInputBox.jsx` (`BUG-221/222`), contraste WCAG AAA em erros/acertos (`SCRUM-235`) e redução de atraso de inicialização/buffering redundante no player (`SCRUM-236`).
- **Evolução DevOps (CI/CD):** inclusão de análise estática Python (`ruff check`) no job `backend-ci`, criação do job `deploy-readiness-ci` (`docker compose config -q` + verificação de alinhamento da versão `v3.0.0`) e atualização de `APP_VERSION` para `3.0.0`.

---

## 4. Repriorização e Justificativa de Mudanças de Escopo (PO)

Durante a Release 3, o Product Backlog foi auditado e repriorizado com base no feedback pedagógico da docente e nas métricas do repositório:

1. **Inclusão da `SCRUM-215` (Checklist Ponderado de Níveis) e `SCRUM-216` (Telemetria Real) na Sprint 5:** atendendo diretamente à recomendação pedagógica de substituir a classificação subjetiva (`easy`/`medium`/`hard`) por critérios objetivos auditáveis e conectar a telemetria do frontend ao backend criado na `SCRUM-95`.
2. **Remoção das USs obsoletas `SCRUM-104` (*Tela de Desafio*) e `SCRUM-127` (*Refatoração de BD*):** ambas estavam sem especificação no backlog e já cobertas pela arquitetura implementada (`ChallengeResolutionPage.jsx` e migrações Alembic normalizadas).
3. **Refinamento da `SCRUM-108` para a Sprint 6 (Release 4):** ajustada de "bloqueio rígido de replays" para **multiplicador/penalidade progressiva de XP por reprodução**, preservando acessibilidade pedagógica para iniciantes sem perder o incentivo de gamificação.
4. **Preparação do Backlog da Sprint 6 (Release 4 — 8 USs + 3 Drivers):** backlog saudável e refinado com `SCRUM-96` (XP), `SCRUM-97` (Progressão de Nível 1–5), `SCRUM-101` (Ranking Global), `SCRUM-108` (Multiplicador de Replays), `SCRUM-217` (Recomendação Adaptativa), `SCRUM-218` (Desafio Diário), `SCRUM-219` (Otimização de Queries/Índices/Code-Splitting) e `SCRUM-220` (Confiabilidade, E2E e Prontidão de Produção).

---

## 5. Qualidade, Pipeline e Testes (`v3.0.0`)

- **Total de testes automatizados aprovados (Q-02):** **575 testes (`0` falhas)** — `450` testes Backend (`pytest`) + `125` testes Frontend (`node --test`, `31` suites).
- **Cobertura de código Backend (Q-01):** **94%** (`1.687` statements, `96` não cobertos — quality gate CI `>= 80%`).
- **Análise Estática Backend (`ruff`):** **0 erros críticos** (`All checks passed!`).
- **Banco de Dados (Alembic):** **8 migrações** aplicadas sequencialmente sem erros até `a7b8c9d0e1f2 (head)`.
- **Build de Produção Frontend (`vite build`):** **1.619 módulos** compilados sem erros em `9.49s`.
- **Deploy Repetível:** `docker-compose.yml` validado com PostgreSQL 16, healthchecks configurados e `APP_VERSION=3.0.0`.

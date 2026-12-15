# Plano de Qualidade e Testes — Release 3 (Acompanhamento S4 e Planejamento S5)

## Dictadle | Sprints 4 e 5 | QA: Vinícius Araújo Cordeiro | Atualizado em: 15/12/2026

Documento complementar às planilhas oficiais (`docs/qualidade/Plano-de-Qualidade.xlsx`, `DoD-Sprint-e-Release.xlsx` e `Plano-de-Teste.docx`), iniciado na Sprint Planning da Sprint 4 (`01/12/2026`), atualizado no fechamento da Sprint 4 (`09/12/2026`) e preparado para a Sprint Planning da Sprint 5 (`15/12/2026`).

## 1. Objetivo, papéis e escopo (Sprint 4)

- **QA (Vinícius Araújo Cordeiro):** planejamento de testes da Release 3, rastreabilidade da Sprint 4 (`CT-28`, `CT-29` e `CT-58` a `CT-73`), execução de regressão, validação dos drivers arquiteturais, verificação de DoD e relatórios de qualidade da R3.
- **PO e DevOps (Matheus Victor Feitosa Pereira):** refinamento do backlog da R3, critérios de aceite em Gherkin, acompanhamento do pipeline CI/CD e versionamento da release.
- **Scrum Master (Vitor Emanuel Vidal):** facilitação das cerimônias ágeis da Sprint 4, acompanhamento das ações da retrospectiva da S3, revisão de PRs e gestão do board no Jira.
- **Foco da Sprint 4 (01/12/2026 a 10/12/2026):** ecossistema completo de Analytics e Dashboard do estudante (`SCRUM-95`, `SCRUM-98`, `SCRUM-99`, `SCRUM-100`, `SCRUM-103` e `SCRUM-119`), além dos Drivers Arquiteturais `DA-DES-DEV-002` (`SCRUM-26`) e `DA-USA-I1-002` (`SCRUM-19`).
- **Foco da Sprint 5 (15/12/2026 a 22/12/2026):** Classificação de Nível por Checklist Ponderado (`SCRUM-215`), Catálogo Interativo de Desafios do Estudante (`SCRUM-105`), Filtros Combinados no Catálogo (`SCRUM-106`), Telemetria Real e Exibição de Nível/Tags na Tela de Desafio (`SCRUM-216`), correção dos bugs de UX/layout (`SCRUM-221` e `SCRUM-222`), revalidação do Driver Arquitetural `DA-DES-I2-01` (`SCRUM-25`) e regressão final da Release 3.

## 2. Metas da planilha oficial (`Plano-de-Qualidade.xlsx`) — Acompanhamento R3

| ID | Item | Meta | Resultado R1 | Resultado R2 Final | Resultado S4 (Parcial R3) | Resultado R3 Final |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| `Q-01` | Cobertura de testes | `>= 70%` (CI gate `80%`) | `64%` | `92%` (`345` backend) | `>= 80%` (`427` backend; CI gate aprovado no run `48448931419`) | `<A preencher na S5>` |
| `Q-02` | Taxa de aprovação | `>= 95%` | `100%` (`150`) | `100%` (`392`) | `100%` (`513`: `427` backend + `86` frontend, `0` falhas) | `<A preencher na S5>` |
| `Q-03` | Critérios de aceite Gherkin | `100%` | `100%` | `100%` | `100%` (`6/6` USs + `2/2` Drivers da S4) | `<A preencher na S5>` |
| `Q-04` | Revisão de código (PRs) | `100%` | `100%` | `100%` | `100%` (`PRs #39` a `#47`) | `<A preencher na S5>` |
| `Q-05` | Tempo de CI | `<= 10 min` | `2 min` | `1.8 min` | `1.3 min` (`75s` no run `48448931419`) | `<A preencher na S5>` |
| `Q-06` | Frequência de deploy | `>= 1` por sprint | `1` | `2` | `<A confirmar>` | `<A preencher na S5>` |
| `Q-07` | Tempo de resposta p95 | `<= 2 s` | Não medido | `1.85 ms` | `1.68 ms` servidor / `3.04 ms` HTTP (pior caso GET `3.28 ms`; `DA-DES-DEV-002 < 300 ms`) | `<A preencher na S5>` |
| `Q-08` | Tratamento de erros | `100%` | `100%` | `100%` | `100%` (HTTP 400/401/403/404/422 e ownership JWT validados) | `<A preencher na S5>` |
| `Q-09` | Documentação / README | `100%` | `100%` | `100%` | `100%` (`README.md`, `docs/README.md` e `docs/release-3/` atualizados) | `<A preencher na S5>` |

## 3. Rastreabilidade e Encerramento de Bugs

- **Sprint 4 (Validado em 09/12/2026):** `18` cenários mapeados no `Plano-de-Teste.docx` v3.0 (`CT-28`, `CT-29` e `CT-58` a `CT-73`) cobrindo `SCRUM-95`, `SCRUM-98`, `SCRUM-99`, `SCRUM-100`, `SCRUM-103` e `SCRUM-119`, além da validação automatizada dos Drivers `DA-USA-I1-002` (`SCRUM-19`) e `DA-DES-DEV-002` (`SCRUM-26`). Evidências registradas em `docs/release-3/sprint-4/testes/`.
- **Sprint 5 (Planejado em 15/12/2026):** `18` novos cenários mapeados no `Plano-de-Teste.docx` v3.1 (`CT-74` a `CT-91`) cobrindo `SCRUM-215`, `SCRUM-105`, `SCRUM-106`, `SCRUM-216` e regressão dos bugs `SCRUM-221` e `SCRUM-222`, além da revalidação do Driver `DA-DES-I2-01` (`SCRUM-25` / `CT-12`).
- **Bugs abertos / resolvidos na S4:** `2` bugs de interface/UX reportados no encerramento da Sprint 4 (`SCRUM-221` — Média e `SCRUM-222` — Alta) e direcionados para correção e regressão na Sprint 5 (suíte automatizada da S4 encerrada com `513/513` testes aprovados).
- **Relatórios finais de QA:** `docs/release-3/Relatorio-de-Qualidade-R3.docx` e `docs/release-3/Relatorio-de-Metricas-e-Riscos-R3.docx` (consolidação ao fim da Sprint 5).

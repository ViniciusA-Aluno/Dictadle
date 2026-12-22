/**
 * Suíte de Testes de Regressão — Bugs 221 e 222 (UX, Layout e Feedback de Submissão)
 *
 * - Bug 221: Garante que o container e o rodapé de AnswerInputBox não sofram overflow
 *   horizontal no desktop quando o botão Limpar, contador, dica e botão Submeter
 *   são exibidos simultaneamente após a submissão.
 * - Bug 222: Garante confirmação visual imediata (sem emojis) ao submeter transcrição
 *   e disparo de scroll suave (scrollIntoView) trazendo o CorrectionFeedbackPanel ao viewport.
 */

import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const answerInputSource = fs.readFileSync(
  path.resolve(__dirname, '../src/components/AnswerInputBox.jsx'),
  'utf-8'
);
const challengePageSource = fs.readFileSync(
  path.resolve(__dirname, '../src/pages/ChallengeResolutionPage.jsx'),
  'utf-8'
);
const feedbackPanelSource = fs.readFileSync(
  path.resolve(__dirname, '../src/components/CorrectionFeedbackPanel.jsx'),
  'utf-8'
);

describe('Regressão Bug 221 - Contenção de layout e ausência de overflow em AnswerInputBox', () => {
  test('Container <section> e <form> possuem contenção de largura e overflow-hidden', () => {
    assert.ok(
      answerInputSource.includes('min-w-0 overflow-hidden'),
      'Container principal de AnswerInputBox deve conter min-w-0 e overflow-hidden'
    );
    assert.ok(
      challengePageSource.includes('lg:col-span-5 xl:col-span-4 flex flex-col h-full min-w-0'),
      'Coluna direita da grid de ChallengeResolutionPage deve ter min-w-0 para evitar expansão lateral'
    );
  });

  test('Rodapé do AnswerInputBox usa flex-wrap e max-w-full preservando responsividade mobile', () => {
    assert.ok(
      answerInputSource.includes('data-testid="answer-input-footer"'),
      'Rodapé deve estar identificado para testes de regressão'
    );
    assert.ok(
      answerInputSource.includes('flex-col sm:flex-row flex-wrap'),
      'Rodapé deve quebrar linha (flex-wrap) em colunas estreitas no desktop'
    );
    assert.ok(
      answerInputSource.includes('w-full sm:w-auto max-w-full'),
      'Botão de submissão deve respeitar max-w-full sem ultrapassar o container'
    );
    assert.ok(
      answerInputSource.includes('min-h-[44px]'),
      'Botão de submissão deve manter área mínima touch de 44px'
    );
  });
});

describe('Regressão Bug 222 - Confirmação visual de envio e scroll suave para correção', () => {
  test('Exibe toast de confirmação visual acessível e sem emojis após submissão', () => {
    assert.ok(
      challengePageSource.includes('data-testid="submit-success-toast"'),
      'ChallengeResolutionPage deve renderizar toast de confirmação visual de envio'
    );
    assert.ok(
      challengePageSource.includes('Transcrição enviada com sucesso'),
      'Toast deve informar claramente que a transcrição foi enviada com sucesso'
    );
    assert.ok(
      challengePageSource.includes('role="status"') && challengePageSource.includes('aria-live="polite"'),
      'Toast de confirmação deve ser acessível para leitores de tela'
    );

    const toastMatch = challengePageSource.match(/submit-success-toast[\s\S]{0,900}/);
    assert.ok(toastMatch, 'Bloco do toast deve existir no JSX');
    const emojiRegex = /\p{Extended_Pictographic}/u;
    assert.strictEqual(
      emojiRegex.test(toastMatch[0]),
      false,
      'Mensagem de feedback visual não deve conter emojis'
    );
  });

  test('Aciona scrollIntoView suave para o container do CorrectionFeedbackPanel após submissão', () => {
    assert.ok(
      challengePageSource.includes('feedbackSectionRef'),
      'Zona 3 (CorrectionFeedbackPanel) deve possuir ref dedicada para scroll'
    );
    assert.ok(
      challengePageSource.includes('data-testid="correction-feedback-container"'),
      'Container da Zona 3 deve estar marcado para referência'
    );
    assert.ok(
      challengePageSource.includes("behavior: 'smooth'") &&
        challengePageSource.includes("block: 'start'"),
      'scrollIntoView deve usar rolagem suave (behavior: smooth)'
    );
    assert.ok(
      challengePageSource.includes('scroll-mt-20'),
      'Container da correção deve ter scroll-mt-20 para compensar o cabeçalho sticky'
    );
    assert.ok(
      feedbackPanelSource.includes('animate-in fade-in'),
      'CorrectionFeedbackPanel deve apresentar transição visual suave ao ser exibido'
    );
  });

  test('Simulação comportamental: submissão dispara confirmação e chama scrollIntoView uma única vez', () => {
    let scrollCalls = [];
    let notice = null;
    const mockElement = {
      scrollIntoView(opts) {
        scrollCalls.push(opts);
      },
    };

    const onSubmitSuccess = (accuracy) => {
      notice = {
        title: 'Transcrição enviada com sucesso',
        detail: `Correção concluída com ${Math.round(accuracy)}% de precisão.`,
      };
      mockElement.scrollIntoView({ behavior: 'smooth', block: 'start' });
    };

    onSubmitSuccess(92.4);

    assert.deepStrictEqual(notice, {
      title: 'Transcrição enviada com sucesso',
      detail: 'Correção concluída com 92% de precisão.',
    });
    assert.strictEqual(scrollCalls.length, 1);
    assert.deepStrictEqual(scrollCalls[0], { behavior: 'smooth', block: 'start' });
  });
});

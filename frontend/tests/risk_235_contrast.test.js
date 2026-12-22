/**
 * Suíte de Testes — Mitigação de Risco (SCRUM-235)
 * Contraste visual de erros, acertos, omissões e sugestões ortográficas (WCAG AAA >= 7:1).
 */

import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const panelSource = fs.readFileSync(
  path.resolve(__dirname, '../src/components/CorrectionFeedbackPanel.jsx'),
  'utf-8'
);
const diffDisplaySource = fs.readFileSync(
  path.resolve(__dirname, '../src/components/DiffFeedbackDisplay.jsx'),
  'utf-8'
);

function hexToRelativeLuminance(hex) {
  const clean = hex.replace('#', '');
  const channels = [0, 2, 4].map((offset) => {
    const val = parseInt(clean.slice(offset, offset + 2), 16) / 255;
    return val <= 0.03928 ? val / 12.92 : Math.pow((val + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * channels[0] + 0.7152 * channels[1] + 0.0722 * channels[2];
}

function contrastRatio(hexA, hexB) {
  const lumA = hexToRelativeLuminance(hexA);
  const lumB = hexToRelativeLuminance(hexB);
  const lighter = Math.max(lumA, lumB);
  const darker = Math.min(lumA, lumB);
  return Number(((lighter + 0.05) / (darker + 0.05)).toFixed(2));
}

describe('Mitigação de Risco (SCRUM-235) - Alto Contraste em Erros e Acertos', () => {
  test('Paletas adotadas atingem contraste WCAG AAA (>= 7:1) para texto normal', () => {
    // Valores oficiais da paleta Tailwind v3
    const pairs = [
      { label: 'Acerto (green-950 sobre green-100)', fg: '#052e16', bg: '#dcfce7' },
      { label: 'Erro (red-950 sobre red-100)', fg: '#450a0a', bg: '#fee2e2' },
      { label: 'Omissão (amber-950 sobre amber-100)', fg: '#451a03', bg: '#fef3c7' },
      { label: 'Sugestão correta (white sobre green-800)', fg: '#ffffff', bg: '#166534' },
      { label: 'Acerto DiffDisplay (emerald-950 sobre emerald-100)', fg: '#022c22', bg: '#d1fae5' },
      { label: 'Erro DiffDisplay (rose-950 sobre rose-100)', fg: '#4c0519', bg: '#ffe4e6' },
    ];

    for (const pair of pairs) {
      const ratio = contrastRatio(pair.fg, pair.bg);
      assert.ok(
        ratio >= 7.0,
        `${pair.label} deve atingir WCAG AAA (>= 7:1), mas obteve ${ratio}:1`
      );
    }
  });

  test('CorrectionFeedbackPanel aplica tokens de alto contraste, bordas reforçadas e tachado visível', () => {
    assert.ok(panelSource.includes('bg-green-100 text-green-950 border-2 border-green-700'));
    assert.ok(panelSource.includes('bg-red-100 text-red-950 border-2 border-red-700'));
    assert.ok(panelSource.includes('decoration-red-700 decoration-2'));
    assert.ok(panelSource.includes('bg-green-800 text-white border border-green-900'));
    assert.ok(panelSource.includes('bg-amber-100 text-amber-950 border-2 border-amber-700 border-dashed'));
  });

  test('DiffFeedbackDisplay mantém paridade visual de alto contraste para acertos, erros e omissões', () => {
    assert.ok(diffDisplaySource.includes('bg-emerald-100 text-emerald-950 border-2 border-emerald-700'));
    assert.ok(diffDisplaySource.includes('bg-rose-100 text-rose-950 border-2 border-rose-700'));
    assert.ok(diffDisplaySource.includes('bg-emerald-800 text-white border border-emerald-900'));
    assert.ok(diffDisplaySource.includes('bg-amber-100 text-amber-950 border-2 border-amber-700 border-dashed'));
  });
});

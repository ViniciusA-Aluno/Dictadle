import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import {
  DIFFICULTY_CRITERIA_CATALOG,
  calculateDifficultyFromCriteria,
  getLevelMeta,
  getCriteriaLabels,
} from '../src/utils/difficultyChecklist.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const SRC_DIR = path.resolve(__dirname, '../src');

test('SCRUM-215 / SCRUM-224 / SCRUM-225 - Checklist Ponderado de Dificuldade', async (t) => {
  await t.test('Catálogo contém exatamente os 6 critérios oficiais com pesos corretos', () => {
    assert.equal(DIFFICULTY_CRITERIA_CATALOG.length, 6);
    const totalMax = DIFFICULTY_CRITERIA_CATALOG.reduce((acc, c) => acc + c.weight, 0);
    assert.equal(totalMax, 14);
  });

  await t.test('Cenário 4 (Gherkin): strong_accent (+3) + slang_connected (+2) = 5 pts -> Nível 2 (Básico)', () => {
    const result = calculateDifficultyFromCriteria(['strong_accent', 'slang_connected']);
    assert.equal(result.difficulty_score, 5);
    assert.equal(result.difficulty_level, 2);
    assert.equal(result.difficulty_label, 'Básico');
    assert.equal(result.difficulty, 'easy');
  });

  await t.test('Cobre todas as 5 faixas de nível (1 a 5) e fallback sem critérios', () => {
    assert.equal(calculateDifficultyFromCriteria([]).difficulty_level, 1);
    assert.equal(calculateDifficultyFromCriteria(['low_audibility']).difficulty_level, 1);
    assert.equal(calculateDifficultyFromCriteria(['fast_speech']).difficulty_level, 2);
    assert.equal(
      calculateDifficultyFromCriteria(['strong_accent', 'fast_speech', 'low_audibility']).difficulty_level,
      3
    );
    assert.equal(
      calculateDifficultyFromCriteria(['strong_accent', 'fast_speech', 'low_audibility', 'advanced_vocab']).difficulty_level,
      4
    );
    assert.equal(
      calculateDifficultyFromCriteria([
        'fast_speech',
        'strong_accent',
        'low_audibility',
        'slang_connected',
        'advanced_vocab',
        'multiple_speakers',
      ]).difficulty_level,
      5
    );
  });

  await t.test('getLevelMeta e getCriteriaLabels traduzem corretamente para exibição na UI', () => {
    const meta = getLevelMeta(3, 'medium');
    assert.equal(meta.label, 'Intermediário');
    assert.deepEqual(getCriteriaLabels(['strong_accent', 'low_audibility']), [
      'Sotaque forte',
      'Baixa audibilidade',
    ]);
  });

  await t.test('Modais de Criação/Edição e ChallengesManager integram DifficultyChecklistSelector e enviam difficulty_criteria', () => {
    const selectorSrc = fs.readFileSync(path.join(SRC_DIR, 'components/DifficultyChecklistSelector.jsx'), 'utf8');
    const createSrc = fs.readFileSync(path.join(SRC_DIR, 'components/CreateChallengeModal.jsx'), 'utf8');
    const editSrc = fs.readFileSync(path.join(SRC_DIR, 'components/EditChallengeModal.jsx'), 'utf8');
    const managerSrc = fs.readFileSync(path.join(SRC_DIR, 'components/ChallengesManager.jsx'), 'utf8');

    assert.match(selectorSrc, /Pontuação:.*Nível/);
    assert.match(createSrc, /DifficultyChecklistSelector/);
    assert.match(createSrc, /difficulty_criteria/);
    assert.match(editSrc, /DifficultyChecklistSelector/);
    assert.match(editSrc, /difficulty_criteria/);
    assert.match(managerSrc, /getLevelMeta/);
    assert.match(managerSrc, /getCriteriaLabels/);
  });
});

import React, { useEffect, useRef } from 'react';
import {
  X,
  Trash2,
  AlertTriangle,
  ShieldCheck,
  AlertCircle,
  Loader2,
} from 'lucide-react';

/**
 * ClearHistoryModal (SCRUM-103 / SCRUM-213)
 *
 * Modal de confirmação acessível para redefinição (arquivamento lógico) das
 * métricas pessoais de estudo e histórico de treino no Dashboard.
 *
 * Garante:
 * - Suporte a fechamento via botão "Cancelar", botão "X", clique fora ou tecla Escape
 *   sem disparar nenhuma requisição DELETE (Cenário 3).
 * - Aviso explícito de Fair Play: indicadores pessoais são zerados, enquanto
 *   posição no ranking e status dos desafios diários permanecem intactos (Cenário 1).
 */
export default function ClearHistoryModal({
  isOpen,
  isSubmitting = false,
  error = null,
  onCancel,
  onConfirm,
}) {
  const cancelButtonRef = useRef(null);

  useEffect(() => {
    if (!isOpen) return;

    // Foco inicial seguro no botão Cancelar para evitar confirmações acidentais
    if (cancelButtonRef.current) {
      cancelButtonRef.current.focus();
    }

    const handleKeyDown = (event) => {
      if (event.key === 'Escape' && !isSubmitting) {
        event.preventDefault();
        if (onCancel) onCancel();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, isSubmitting, onCancel]);

  if (!isOpen) return null;

  const handleBackdropClick = (event) => {
    if (event.target === event.currentTarget && !isSubmitting && onCancel) {
      onCancel();
    }
  };

  return (
    <div
      className="fixed inset-0 bg-slate-900/50 backdrop-blur-sm z-50 flex items-center justify-center p-3 sm:p-4"
      onClick={handleBackdropClick}
      data-testid="clear-history-backdrop"
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="clear-history-modal-title"
        aria-describedby="clear-history-modal-description"
        className="bg-white rounded-2xl sm:rounded-3xl border border-slate-200 shadow-2xl max-w-lg w-full overflow-hidden"
      >
        {/* Cabeçalho */}
        <div className="p-5 sm:p-6 bg-rose-50/80 border-b border-rose-100 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-rose-600 text-white flex items-center justify-center shadow-sm flex-shrink-0">
              <AlertTriangle className="w-5 h-5" aria-hidden="true" />
            </div>
            <div>
              <h3
                id="clear-history-modal-title"
                className="text-base font-extrabold text-slate-800 leading-tight"
              >
                Limpar Histórico de Métricas
              </h3>
              <p className="text-xs text-rose-700 font-semibold">
                Redefinição do ciclo pessoal de estudos
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onCancel}
            disabled={isSubmitting}
            aria-label="Fechar modal de confirmação"
            className="p-1.5 text-slate-500 hover:text-slate-700 disabled:opacity-50 rounded-xl hover:bg-white/70 transition cursor-pointer"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        {/* Corpo */}
        <div className="p-5 sm:p-6 space-y-4 text-xs">
          <p
            id="clear-history-modal-description"
            className="text-slate-700 leading-relaxed text-sm"
          >
            Ao confirmar, seus <strong>indicadores pessoais de estudo serão zerados</strong>{' '}
            (tentativas exibidas, precisão média, palavras para revisar e histórico visível no
            Dashboard) para que você acompanhe um novo ciclo de evolução.
          </p>

          {/* Aviso de Integridade Competitiva / Fair Play */}
          <div className="p-3.5 bg-emerald-50 border border-emerald-200 rounded-2xl flex items-start gap-2.5 text-emerald-800">
            <ShieldCheck className="w-4 h-4 mt-0.5 flex-shrink-0 text-emerald-600" aria-hidden="true" />
            <p className="leading-relaxed">
              <strong>Fair Play garantido:</strong> sua posição e pontuação no ranking, bem como o
              status dos desafios diários já concluídos, <strong>permanecerão intactos</strong>.
            </p>
          </div>

          {/* Erro de API */}
          {error && (
            <div
              role="alert"
              className="p-3 bg-rose-50 border border-rose-200 rounded-xl flex items-start gap-2 text-rose-700"
            >
              <AlertCircle className="w-4 h-4 mt-0.5 flex-shrink-0" aria-hidden="true" />
              <span>{error}</span>
            </div>
          )}

          {/* Ações */}
          <div className="pt-3 flex items-center justify-end gap-2 border-t border-slate-100">
            <button
              ref={cancelButtonRef}
              type="button"
              onClick={onCancel}
              disabled={isSubmitting}
              className="px-4 py-2 bg-slate-100 hover:bg-slate-200 disabled:opacity-50 text-slate-700 font-semibold rounded-xl text-xs transition cursor-pointer"
            >
              Cancelar
            </button>

            <button
              type="button"
              onClick={onConfirm}
              disabled={isSubmitting}
              className="px-4 py-2 bg-rose-600 hover:bg-rose-700 disabled:bg-rose-400 text-white font-bold rounded-xl text-xs transition flex items-center gap-2 shadow-sm cursor-pointer"
            >
              {isSubmitting ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                  <span>Limpando histórico...</span>
                </>
              ) : (
                <>
                  <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Confirmar Limpeza</span>
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

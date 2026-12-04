"""
Rotas de Analytics e Dashboard do Estudante (SCRUM-119 / SCRUM-209).
Disponibiliza indicadores personalizados de desempenho estritamente isolados
ao estudante autenticado via JWT.
"""
from flask import Blueprint, jsonify, request
from app.routes.auth_routes import get_authenticated_user
from app.services.weak_words_service import WeakWordsService

dashboard_bp = Blueprint("dashboard", __name__, url_prefix="/api/dashboard")


@dashboard_bp.route("/weak-words", methods=["GET"])
def get_weak_words():
    """
    Retorna o ranking (top N, padrão 10) das palavras em inglês mais erradas ou omitidas
    pelo estudante autenticado, ordenadas por frequência decrescente (SCRUM-119 / SCRUM-209).
    Exige autenticação JWT válida e garante isolamento estrito por user_id.
    """
    user, auth_error = get_authenticated_user()
    if auth_error:
        return auth_error

    limit = WeakWordsService.sanitize_limit(request.args.get("limit"))
    weak_words = WeakWordsService.get_weak_words(user_id=user.id, limit=limit)

    return jsonify({
        "weak_words": weak_words,
        "total": len(weak_words),
        "limit": limit,
    }), 200

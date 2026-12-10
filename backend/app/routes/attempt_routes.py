"""
Rotas de gestão e arquivamento lógico do histórico pessoal de tentativas
(SCRUM-103 / SCRUM-212 / CT-28 e CT-29).

Disponibiliza os endpoints:
- GET /api/attempts/me: retorna indicadores pessoais e tentativas ativas (não arquivadas).
- DELETE /api/attempts/me: realiza soft delete (archived_at = NOW()) das tentativas pessoais
  do estudante autenticado, preservando ranking e trava de desafios diários.
- DELETE /api/attempts/<id>: realiza soft delete de uma tentativa específica mediante
  validação estrita de propriedade JWT (HTTP 403 Forbidden para tentativas de terceiros).
"""
from flask import Blueprint, jsonify, request
from app.routes.auth_routes import get_authenticated_user
from app.services.attempt_history_service import AttemptHistoryService

attempt_bp = Blueprint("attempts", __name__, url_prefix="/api/attempts")


def _extract_forbidden_target_user_id(current_user_id: int) -> bool:
    """
    Bloqueia tentativas explícitas de manipulação de métricas de terceiros via
    parâmetros de query ou corpo JSON em /api/attempts/me (CT-29).
    """
    candidates = []
    if "user_id" in request.args:
        candidates.append(request.args.get("user_id"))

    payload = request.get_json(silent=True)
    if isinstance(payload, dict) and "user_id" in payload:
        candidates.append(payload.get("user_id"))

    for raw_target in candidates:
        if raw_target is None or str(raw_target).strip() == "":
            continue
        try:
            target_id = int(raw_target)
        except (TypeError, ValueError):
            return True
        if target_id != current_user_id:
            return True

    return False


@attempt_bp.route("/me", methods=["GET"])
def get_my_attempts_summary():
    """
    Retorna indicadores pessoais e histórico paginado de tentativas ativas (não arquivadas)
    do estudante autenticado (SCRUM-100 / SCRUM-206 / SCRUM-103).

    Query params opcionais:
    - page: número da página (padrão 1)
    - per_page: itens por página (padrão 10, máximo 100)
    - difficulty: filtro opcional por dificuldade (easy, medium, hard)
    """
    user, auth_error = get_authenticated_user()
    if auth_error:
        return auth_error

    raw_difficulty = request.args.get("difficulty")
    normalized_difficulty, difficulty_error = AttemptHistoryService.normalize_difficulty_filter(
        raw_difficulty
    )
    if difficulty_error:
        return jsonify({"error": difficulty_error}), 400

    page = request.args.get("page", 1)
    per_page = request.args.get("per_page", AttemptHistoryService.DEFAULT_RECENT_LIMIT)

    summary = AttemptHistoryService.get_personal_summary(
        user_id=user.id,
        page=page,
        per_page=per_page,
        difficulty=normalized_difficulty,
    )
    return jsonify(summary), 200


@attempt_bp.route("/me", methods=["DELETE"])
def archive_my_attempts():
    """
    Redefine (arquiva logicamente) todas as métricas pessoais e histórico de treino
    do estudante autenticado (SCRUM-103 / CT-28 / CT-29).
    """
    user, auth_error = get_authenticated_user()
    if auth_error:
        return auth_error

    if _extract_forbidden_target_user_id(user.id):
        return jsonify({
            "error": "Você não tem permissão para redefinir métricas de outro usuário."
        }), 403

    result = AttemptHistoryService.archive_all_user_attempts(user_id=user.id)
    return jsonify(result), 200


@attempt_bp.route("/<int:attempt_id>", methods=["DELETE"])
def archive_attempt_by_id(attempt_id: int):
    """
    Arquiva logicamente uma tentativa específica com validação estrita de propriedade JWT
    (retorna HTTP 403 Forbidden se a tentativa pertencer a outro usuário).
    """
    user, auth_error = get_authenticated_user()
    if auth_error:
        return auth_error

    result, error = AttemptHistoryService.archive_single_attempt(
        attempt_id=attempt_id,
        requester_user_id=user.id,
    )
    if error:
        message, status_code = error
        return jsonify({"error": message}), status_code

    return jsonify(result), 200

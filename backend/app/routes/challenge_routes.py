"""
Rotas para consumo de Desafios e Reprodução de Mídia (SCRUM-145 / US-91 / US-88).
Disponibiliza os endpoints necessários para que o aluno receba os dados de reprodução
de forma segura e em estrita conformidade com a política Anti-Cheat (sem gabarito),
além do CRUD de gestão e edição de desafios pelo Administrador (SCRUM-88 / SCRUM-134).
"""
from datetime import datetime, timezone
import time
from flask import Blueprint, request, jsonify, make_response
from sqlalchemy import func
from app.extensions import db
from app.models.challenge import Challenge
from app.models.user_attempt import UserAttempt
from app.routes.auth_routes import get_authenticated_user
from app.services.validators import (
    validate_challenge_payload,
    validate_challenge_update_payload,
    validate_submission_payload,
    validate_attempt_telemetry,
    sanitize_pagination_params
)
from app.services.correction_service import evaluate_transcription
from app.services.word_diff import WordDiffService
from app.services.weak_words_service import WeakWordsService

challenge_bp = Blueprint("challenges", __name__, url_prefix="/api/challenges")

@challenge_bp.route("", methods=["GET"])
@challenge_bp.route("/", methods=["GET"])
def list_challenges():
    """
    Listagem paginada de desafios com filtros e busca (SCRUM-137 / US-90).
    Acesso restrito para administradores (role == 'admin').
    Suporta paginação (page, per_page), busca textual por título (search)
    e filtros por dificuldade (difficulty), sotaque (accent) e status (status/is_active).
    """
    user, auth_error = get_authenticated_user()
    if auth_error:
        return auth_error

    if user.role != "admin":
        return jsonify({"error": "Acesso restrito para administradores."}), 403

    page_raw = request.args.get("page", 1)
    per_page_raw = request.args.get("per_page", 10)
    page, per_page = sanitize_pagination_params(page_raw, per_page_raw, default_per_page=10)

    search = request.args.get("search", "", type=str).strip()
    difficulty = request.args.get("difficulty", "", type=str).strip().lower()
    accent = request.args.get("accent", "", type=str).strip()
    status = request.args.get("status", "", type=str).strip().lower()
    is_active_raw = request.args.get("is_active", None)

    query = Challenge.query

    # Busca textual no título do desafio
    if search:
        search_pattern = f"%{search}%"
        query = query.filter(Challenge.title.ilike(search_pattern))

    # Filtro por dificuldade
    if difficulty and difficulty != "all":
        query = query.filter(Challenge.difficulty == difficulty)

    # Filtro por sotaque
    if accent and accent.lower() != "all":
        accent_pattern = f"%{accent}%"
        query = query.filter(Challenge.accent.ilike(accent_pattern))

    # Filtro por status (ativo / inativo)
    if status == "active" or is_active_raw in ("true", "1", "True"):
        query = query.filter(Challenge.is_active.is_(True))
    elif status in ("inactive", "disabled") or is_active_raw in ("false", "0", "False"):
        query = query.filter(Challenge.is_active.is_(False))

    query = query.order_by(Challenge.created_at.desc(), Challenge.id.desc())
    pagination = query.paginate(page=page, per_page=per_page, error_out=False)

    challenges_data = [c.to_admin_dict() for c in pagination.items]

    return jsonify({
        "challenges": challenges_data,
        "total": pagination.total,
        "page": pagination.page,
        "per_page": pagination.per_page,
        "pages": pagination.pages,
        "has_prev": pagination.has_prev,
        "has_next": pagination.has_next
    }), 200

@challenge_bp.route("", methods=["POST"])
@challenge_bp.route("/", methods=["POST"])
def create_challenge():
    """
    Criação de novos desafios de transcrição (SCRUM-129 / SCRUM-130 / US-87).
    Acesso estritamente restrito para administradores (role == 'admin').
    Recebe os metadados do vídeo, recortes temporais e gabarito oficial,
    validando estritamente os campos e a integridade da URL do YouTube.
    """
    user, auth_error = get_authenticated_user()
    if auth_error:
        return auth_error

    if user.role != "admin":
        return jsonify({"error": "Acesso restrito para administradores."}), 403

    data = request.get_json(silent=True) or {}
    is_valid, error_msg, clean_data = validate_challenge_payload(data)
    if not is_valid:
        return jsonify({"error": error_msg}), 400

    challenge = Challenge(
        title=clean_data["title"],
        video_url=clean_data["video_url"],
        youtube_video_id=clean_data["youtube_video_id"],
        start_time_seconds=clean_data["start_time_seconds"],
        end_time_seconds=clean_data["end_time_seconds"],
        difficulty=clean_data["difficulty"],
        difficulty_criteria=clean_data["difficulty_criteria"],
        difficulty_score=clean_data["difficulty_score"],
        difficulty_level=clean_data["difficulty_level"],
        accent=clean_data["accent"],
        transcript_official=clean_data["transcript_official"],
        is_active=True
    )

    db.session.add(challenge)
    db.session.commit()

    return jsonify({
        "message": "Desafio cadastrado com sucesso!",
        "challenge": challenge.to_admin_dict()
    }), 201

@challenge_bp.route("/<int:challenge_id>", methods=["GET"])
def get_challenge_by_id(challenge_id: int):
    """
    Retorna os dados completos do desafio para carga no formulário de edição (SCRUM-88).
    Acesso restrito para administradores (role == 'admin').
    """
    user, auth_error = get_authenticated_user()
    if auth_error:
        return auth_error

    if user.role != "admin":
        return jsonify({"error": "Acesso restrito para administradores."}), 403

    challenge = db.session.get(Challenge, challenge_id) if hasattr(db.session, "get") else Challenge.query.get(challenge_id)
    if not challenge:
        return jsonify({"error": "Desafio não encontrado"}), 404

    return jsonify({"challenge": challenge.to_admin_dict()}), 200

@challenge_bp.route("/<int:challenge_id>", methods=["PUT"])
def update_challenge(challenge_id: int):
    """
    Atualização de dados cadastrais e pedagógicos de Desafio existente (SCRUM-88 / SCRUM-134).
    Acesso estritamente restrito para administradores (role == 'admin').
    Revalida a janela pedagógica de 10 a 15 segundos (retorna 422 em caso de violação)
    e atualiza o timestamp updated_at.
    """
    user, auth_error = get_authenticated_user()
    if auth_error:
        return auth_error

    if user.role != "admin":
        return jsonify({"error": "Acesso restrito para administradores."}), 403

    challenge = db.session.get(Challenge, challenge_id) if hasattr(db.session, "get") else Challenge.query.get(challenge_id)
    if not challenge:
        return jsonify({"error": "Desafio não encontrado"}), 404

    data = request.get_json(silent=True) or {}
    is_valid, error_msg, clean_data, status_code = validate_challenge_update_payload(data, current_challenge=challenge)
    if not is_valid:
        return jsonify({"error": error_msg}), status_code

    if "title" in clean_data:
        challenge.title = clean_data["title"]
    if "video_url" in clean_data:
        challenge.video_url = clean_data["video_url"]
        challenge.youtube_video_id = clean_data["youtube_video_id"]
    if "start_time_seconds" in clean_data:
        challenge.start_time_seconds = clean_data["start_time_seconds"]
    if "end_time_seconds" in clean_data:
        challenge.end_time_seconds = clean_data["end_time_seconds"]
    if "difficulty" in clean_data:
        challenge.difficulty = clean_data["difficulty"]
    if "difficulty_criteria" in clean_data:
        challenge.difficulty_criteria = clean_data["difficulty_criteria"]
    if "difficulty_score" in clean_data:
        challenge.difficulty_score = clean_data["difficulty_score"]
    if "difficulty_level" in clean_data:
        challenge.difficulty_level = clean_data["difficulty_level"]
    if "accent" in clean_data:
        challenge.accent = clean_data["accent"]
    if "transcript_official" in clean_data:
        challenge.transcript_official = clean_data["transcript_official"]
    if "is_active" in clean_data:
        challenge.is_active = clean_data["is_active"]

    challenge.updated_at = datetime.now(timezone.utc)
    db.session.commit()

    return jsonify({
        "message": "Desafio atualizado com sucesso!",
        "challenge": challenge.to_admin_dict()
    }), 200

def _build_playback_response(payload: dict, elapsed_ms: float, status_code: int = 200):
    """
    Constrói resposta otimizada para metadados de reprodução (SCRUM-25 / DA-DES-I2-01):
    - Server-Timing: permite auditoria direta da latência de entrega dos metadados do clipe.
    - Cache-Control: cache privado curto com stale-while-revalidate reduzindo latência em trocas/reaberturas.
    """
    response = make_response(jsonify(payload), status_code)
    response.headers["Server-Timing"] = f"playback-meta;dur={elapsed_ms:.2f}"
    response.headers["Cache-Control"] = "private, max-age=60, stale-while-revalidate=120"
    return response


@challenge_bp.route("/<int:challenge_id>/playback", methods=["GET"])
def get_challenge_playback(challenge_id: int):
    """
    Cenários 1, 3 e 4:
    Retorna os metadados necessários para o player IFrame reproduzir o recorte de mídia.
    Exige autenticação JWT válida e nunca expõe a transcrição oficial (transcript_official).
    """
    started_at = time.perf_counter()
    user, auth_error = get_authenticated_user()
    if auth_error:
        return auth_error

    challenge = db.session.get(Challenge, challenge_id) if hasattr(db.session, "get") else Challenge.query.get(challenge_id)
    if not challenge or not challenge.is_active:
        return jsonify({"error": "Desafio não encontrado"}), 404

    if not challenge.youtube_video_id:
        return jsonify({"error": "Mídia do desafio corrompida ou inválida"}), 422

    elapsed_ms = (time.perf_counter() - started_at) * 1000.0
    return _build_playback_response(challenge.to_playback_dict(), elapsed_ms, 200)

@challenge_bp.route("/daily/playback", methods=["GET"])
def get_daily_challenge_playback():
    """
    Endpoint de conveniência para obter a reprodução do desafio diário ativo.
    """
    started_at = time.perf_counter()
    user, auth_error = get_authenticated_user()
    if auth_error:
        return auth_error

    challenge = Challenge.query.filter_by(is_active=True).order_by(Challenge.id.asc()).first()
    if not challenge:
        return jsonify({"error": "Desafio não encontrado"}), 404

    elapsed_ms = (time.perf_counter() - started_at) * 1000.0
    return _build_playback_response(challenge.to_playback_dict(), elapsed_ms, 200)

@challenge_bp.route("/active", methods=["GET"])
def list_active_challenges():
    """
    Retorna a lista paginada de desafios ativos para o Catálogo do Estudante (SCRUM-105 / SCRUM-226)
    com suporte a filtros combinados (SCRUM-106 / SCRUM-229: level 1-5, difficulty, accent,
    status pending/completed e search), enriquecida com os indicadores individuais do aluno
    autenticado (user_attempts_count, best_accuracy e is_completed >= 80.0%).
    Em estrita conformidade com a política Anti-Cheat (nunca expõe transcript_official).
    """
    started_at = time.perf_counter()
    user, auth_error = get_authenticated_user()
    if auth_error:
        return auth_error

    page_raw = request.args.get("page", 1)
    per_page_raw = request.args.get("per_page", 12)
    page, per_page = sanitize_pagination_params(page_raw, per_page_raw, default_per_page=12)

    level_raw = request.args.get("level", "", type=str).strip()
    difficulty = request.args.get("difficulty", "", type=str).strip().lower()
    accent = request.args.get("accent", "", type=str).strip()
    status_filter = request.args.get("status", "all", type=str).strip().lower() or "all"
    search = request.args.get("search", "", type=str).strip()

    level_value = None
    if level_raw and level_raw.lower() != "all":
        try:
            level_value = int(level_raw)
        except (ValueError, TypeError):
            return jsonify({"error": "Parâmetro 'level' inválido. O nível deve ser um número inteiro entre 1 e 5."}), 400
        if level_value < 1 or level_value > 5:
            return jsonify({"error": "Parâmetro 'level' inválido. O nível deve estar entre 1 e 5."}), 400

    if difficulty and difficulty not in ("all", "easy", "medium", "hard"):
        return jsonify({"error": "Parâmetro 'difficulty' inválido. Use easy, medium, hard ou all."}), 400

    if status_filter not in ("all", "pending", "completed"):
        return jsonify({"error": "Parâmetro 'status' inválido. Use all, pending ou completed."}), 400

    query = Challenge.query.filter(Challenge.is_active.is_(True))

    if level_value is not None:
        query = query.filter(Challenge.difficulty_level == level_value)

    if difficulty and difficulty != "all":
        query = query.filter(Challenge.difficulty == difficulty)

    if accent and accent.lower() != "all":
        query = query.filter(Challenge.accent.ilike(accent))

    if search:
        query = query.filter(Challenge.title.ilike(f"%{search}%"))

    if status_filter in ("pending", "completed"):
        completed_challenge_ids_subq = (
            db.session.query(UserAttempt.challenge_id)
            .filter(
                UserAttempt.user_id == user.id,
                UserAttempt.archived_at.is_(None),
                UserAttempt.accuracy_percentage >= 80.0,
            )
            .distinct()
        )
        if status_filter == "completed":
            query = query.filter(Challenge.id.in_(completed_challenge_ids_subq))
        else:
            query = query.filter(~Challenge.id.in_(completed_challenge_ids_subq))

    query = query.order_by(Challenge.id.asc())
    pagination = query.paginate(page=page, per_page=per_page, error_out=False)

    challenge_ids = [c.id for c in pagination.items]
    attempts_stats = {}
    if challenge_ids:
        rows = (
            db.session.query(
                UserAttempt.challenge_id,
                func.count(UserAttempt.id).label("attempts_count"),
                func.max(UserAttempt.accuracy_percentage).label("best_accuracy"),
            )
            .filter(
                UserAttempt.user_id == user.id,
                UserAttempt.archived_at.is_(None),
                UserAttempt.challenge_id.in_(challenge_ids),
            )
            .group_by(UserAttempt.challenge_id)
            .all()
        )
        for row in rows:
            best_acc = (
                round(float(row.best_accuracy), 2)
                if row.best_accuracy is not None
                else None
            )
            attempts_stats[row.challenge_id] = {
                "user_attempts_count": int(row.attempts_count or 0),
                "best_accuracy": best_acc,
                "is_completed": best_acc is not None and best_acc >= 80.0,
            }

    challenges_data = []
    for c in pagination.items:
        item = c.to_playback_dict()
        stats = attempts_stats.get(
            c.id,
            {
                "user_attempts_count": 0,
                "best_accuracy": None,
                "is_completed": False,
            },
        )
        item.update(stats)
        challenges_data.append(item)

    elapsed_ms = (time.perf_counter() - started_at) * 1000.0
    return _build_playback_response(
        {
            "challenges": challenges_data,
            "total": pagination.total,
            "page": pagination.page,
            "per_page": pagination.per_page,
            "pages": pagination.pages,
            "has_prev": pagination.has_prev,
            "has_next": pagination.has_next,
        },
        elapsed_ms,
        200,
    )


@challenge_bp.route("/<int:challenge_id>/submit", methods=["POST"])
def submit_challenge_attempt(challenge_id: int):
    """
    Submissão de transcrição do estudante para um desafio (SCRUM-109 / SCRUM-185 / DA-DES-DEV-002).
    Exige autenticação JWT válida, valida o payload (não vazio, máx 500 caracteres),
    persiste a tentativa na tabela user_attempts, emite telemetria Server-Timing (< 300ms)
    e libera o gabarito oficial apenas após a submissão (política Anti-Cheat).
    """
    request_start_ns = time.perf_counter_ns()

    user, auth_error = get_authenticated_user()
    if auth_error:
        return auth_error

    challenge = db.session.get(Challenge, challenge_id) if hasattr(db.session, "get") else Challenge.query.get(challenge_id)
    if not challenge or not challenge.is_active:
        return jsonify({"error": "Desafio não encontrado"}), 404

    data = request.get_json(silent=True)
    if data is None:
        return jsonify({"error": "A transcrição não pode estar vazia."}), 400

    is_valid, error_msg, clean_transcript, status_code = validate_submission_payload(data)
    if not is_valid:
        return jsonify({"error": error_msg}), status_code

    telemetry_valid, telemetry_err, telemetry_data, telemetry_status = validate_attempt_telemetry(data)
    if not telemetry_valid:
        return jsonify({"error": telemetry_err}), telemetry_status

    evaluation = WordDiffService.build_feedback(clean_transcript, challenge.transcript_official)

    attempt = UserAttempt(
        user_id=user.id,
        challenge_id=challenge.id,
        submitted_transcript=clean_transcript,
        accuracy_percentage=evaluation["accuracy_percentage"],
        words_total=evaluation["words_total"],
        words_correct=evaluation["words_correct"],
        edit_distance=evaluation["edit_distance"],
        time_spent_seconds=telemetry_data["time_spent_seconds"],
        replays_used=telemetry_data["replays_used"],
    )
    db.session.add(attempt)
    db.session.flush()
    WeakWordsService.record_attempt_word_errors(attempt, evaluation["diff"])
    db.session.commit()

    total_processing_time_ms = round(
        (time.perf_counter_ns() - request_start_ns) / 1_000_000.0, 4
    )

    response = make_response(
        jsonify({
            "message": "Transcrição avaliada com sucesso!",
            "attempt": attempt.to_dict(),
            "accuracy_percentage": evaluation["accuracy_percentage"],
            "words_total": evaluation["words_total"],
            "words_correct": evaluation["words_correct"],
            "edit_distance": evaluation["edit_distance"],
            "execution_time_ms": evaluation["execution_time_ms"],
            "total_processing_time_ms": total_processing_time_ms,
            "is_perfect": evaluation["is_perfect"],
            "normalized_transcript": evaluation["normalized_submitted"],
            "normalized_official_transcript": evaluation["normalized_expected"],
            "diff": evaluation["diff"],
            "comparison": evaluation["comparison"],
            "student_tokens": evaluation["student_tokens"],
            "official_tokens": evaluation["official_tokens"],
            "transcript_official": challenge.transcript_official,
        }),
        200,
    )
    response.headers["Server-Timing"] = (
        f"diff;dur={evaluation['execution_time_ms']:.2f}, "
        f"total;dur={total_processing_time_ms:.2f}"
    )
    response.headers["X-Response-Time-Ms"] = f"{total_processing_time_ms:.2f}"
    return response

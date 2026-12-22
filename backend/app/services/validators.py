"""
Serviço de validações e regras de negócio de entrada para o Dictadle.
Centraliza as checagens de formato, complexidade de credenciais e sanitização
para permitir testes unitários isolados e reutilização em múltiplos controladores.
"""
import re
from typing import Tuple, Optional, Any
from app.services.difficulty_calculator import DifficultyCalculatorService

EMAIL_REGEX = re.compile(r"^[^@\s]+@[^@\s]+\.[^@\s]+$")

def validate_email(email: Optional[str]) -> Tuple[bool, Optional[str]]:
    """
    Valida se o e-mail foi fornecido e segue um formato válido.
    Retorna (True, None) se válido ou (False, mensagem_de_erro) se inválido.
    """
    if email is None or not isinstance(email, str):
        return False, "Informe um e-mail válido."
    
    clean_email = email.strip()
    if not clean_email:
        return False, "Informe um e-mail válido."
    
    if not EMAIL_REGEX.match(clean_email):
        return False, "Informe um e-mail válido."
        
    return True, None

def validate_password_complexity(password: Optional[str]) -> Tuple[bool, Optional[str]]:
    """
    Valida os requisitos mínimos de segurança de senha:
    - Mínimo de 8 caracteres
    - Pelo menos uma letra
    - Pelo menos um número
    """
    if password is None or not isinstance(password, str):
        return False, "A senha deve conter no mínimo 8 caracteres, incluindo pelo menos uma letra e um número."
        
    if len(password) < 8 or not re.search(r"[A-Za-z]", password) or not re.search(r"\d", password):
        return False, "A senha deve conter no mínimo 8 caracteres, incluindo pelo menos uma letra e um número."
        
    return True, None

def validate_username(username: Optional[str], min_length: int = 3) -> Tuple[bool, Optional[str]]:
    """
    Valida se o username foi fornecido e atende ao tamanho mínimo.
    """
    if username is None or not isinstance(username, str):
        return False, "Preencha o nome de usuário."
        
    clean_username = username.strip()
    if not clean_username:
        return False, "Preencha o nome de usuário."
        
    if len(clean_username) < min_length:
        return False, f"O nome de usuário deve conter no mínimo {min_length} caracteres."
        
    return True, None

def validate_password_change(
    current_password: Optional[str],
    new_password: Optional[str],
    is_current_password_valid: bool
) -> Tuple[bool, Optional[str]]:
    """
    Valida as regras de negócio para alteração de senha (US-04):
    1. Preenchimento obrigatório de senha atual e nova senha.
    2. Validação da senha atual informada.
    3. Nova senha não pode ser idêntica à senha atual.
    4. Nova senha deve atender aos critérios de complexidade.
    """
    if not current_password or not new_password:
        return False, "Informe a senha atual e a nova senha."
        
    if not is_current_password_valid:
        return False, "A senha atual está incorreta"
        
    if current_password == new_password:
        return False, "A nova senha deve ser diferente da senha atual"
        
    is_complex, err = validate_password_complexity(new_password)
    if not is_complex:
        return False, err
        
    return True, None

def sanitize_pagination_params(
    page: Any,
    per_page: Any,
    default_per_page: int = 10,
    max_per_page: int = 100
) -> Tuple[int, int]:
    """
    Higieniza e normaliza parâmetros de paginação (US-05).
    Garante que valores nulos, strings inválidas ou inteiros negativos retornem valores seguros.
    """
    # Trata página
    try:
        clean_page = int(page)
        if clean_page < 1:
            clean_page = 1
    except (ValueError, TypeError):
        clean_page = 1

    # Trata registros por página
    try:
        clean_per_page = int(per_page)
        if clean_per_page < 1:
            clean_per_page = default_per_page
        elif clean_per_page > max_per_page:
            clean_per_page = max_per_page
    except (ValueError, TypeError):
        clean_per_page = default_per_page

    return clean_page, clean_per_page

def validate_challenge_payload(data: Any) -> Tuple[bool, Optional[str], Optional[dict]]:
    """
    Valida as regras de negócio para cadastro de Desafio de Transcrição (SCRUM-129 / US-87):
    - Título obrigatório (máx 150 caracteres).
    - URL do vídeo obrigatória e formato válido do YouTube.
    - Intervalo de tempo: start_time >= 0, end_time > start_time e duração entre 5s e 30s.
    - Nível de dificuldade: 'easy', 'medium' ou 'hard'.
    - Transcrição oficial (gabarito) obrigatória.
    """
    from app.services.video_service import VideoService

    if not isinstance(data, dict):
        return False, "Corpo da requisição deve ser um objeto JSON.", None

    title = data.get("title")
    if not title or not isinstance(title, str) or not title.strip():
        return False, "O título do desafio é obrigatório.", None
    clean_title = title.strip()
    if len(clean_title) > 150:
        return False, "O título deve ter no máximo 150 caracteres.", None

    video_url = data.get("video_url")
    if not video_url or not isinstance(video_url, str) or not video_url.strip():
        return False, "A URL do vídeo é obrigatória.", None
    clean_video_url = video_url.strip()

    is_valid_url, video_id, url_err = VideoService.validate_video_url(clean_video_url)
    if not is_valid_url:
        return False, url_err or "URL do YouTube inválida ou ID do vídeo não encontrado.", None

    # Suporta start_time_seconds ou start_time
    raw_start = data.get("start_time_seconds", data.get("start_time"))
    raw_end = data.get("end_time_seconds", data.get("end_time"))

    if raw_start is None:
        return False, "O segundo de início do trecho (start_time) é obrigatório.", None
    if raw_end is None:
        return False, "O segundo de fim do trecho (end_time) é obrigatório.", None

    try:
        start_time = int(raw_start)
        end_time = int(raw_end)
    except (ValueError, TypeError):
        return False, "Os tempos de início e fim devem ser números inteiros em segundos.", None

    if start_time < 0:
        return False, "O tempo inicial não pode ser negativo.", None

    if end_time <= start_time:
        return False, "O tempo final deve ser maior que o tempo inicial.", None

    duration = end_time - start_time
    if duration < 5:
        return False, "O trecho do desafio deve ter no mínimo 5 segundos.", None
    if duration > 30:
        return False, "O trecho do desafio deve ter no máximo 30 segundos (clipes curtos recomendados de 10 a 15 segundos).", None

    if "difficulty_criteria" in data and data.get("difficulty_criteria") is not None:
        ok_criteria, err_criteria, calc = DifficultyCalculatorService.validate_and_calculate(
            data.get("difficulty_criteria")
        )
        if not ok_criteria:
            return False, err_criteria, None
        difficulty = calc["difficulty"]
        difficulty_criteria = calc["difficulty_criteria"]
        difficulty_score = calc["difficulty_score"]
        difficulty_level = calc["difficulty_level"]
    else:
        difficulty = (data.get("difficulty") or "medium").strip().lower()
        if difficulty not in ("easy", "medium", "hard"):
            return False, "Nível de dificuldade inválido. Escolha entre: easy, medium ou hard.", None
        legacy_calc = DifficultyCalculatorService.from_legacy_difficulty(difficulty)
        difficulty_criteria = legacy_calc["difficulty_criteria"]
        difficulty_score = legacy_calc["difficulty_score"]
        difficulty_level = legacy_calc["difficulty_level"]

    accent = (data.get("accent") or "American").strip()
    if len(accent) > 50:
        return False, "O sotaque deve ter no máximo 50 caracteres.", None

    # Suporta transcript_official ou transcript
    transcript = data.get("transcript_official", data.get("transcript"))
    if not transcript or not isinstance(transcript, str) or not transcript.strip():
        return False, "A transcrição oficial (gabarito) é obrigatória.", None
    clean_transcript = transcript.strip()

    return True, None, {
        "title": clean_title,
        "video_url": clean_video_url,
        "youtube_video_id": video_id,
        "start_time_seconds": start_time,
        "end_time_seconds": end_time,
        "difficulty": difficulty,
        "difficulty_criteria": difficulty_criteria,
        "difficulty_score": difficulty_score,
        "difficulty_level": difficulty_level,
        "accent": accent,
        "transcript_official": clean_transcript
    }


def validate_challenge_update_payload(data: Any, current_challenge: Any = None) -> Tuple[bool, Optional[str], Optional[dict], int]:
    """
    Valida as regras pedagógicas e de integridade para atualização de Desafio (SCRUM-88 / US-88):
    - Duração obrigatória na janela de 10 a 15 segundos (10 <= end_time - start_time <= 15).
    - Status 422 para violações de duração ou gabarito vazio/superior a 500 caracteres.
    - Status 400 para erros sintáticos de payload, enums ou formatação.
    """
    from app.services.video_service import VideoService

    if not isinstance(data, dict):
        return False, "Corpo da requisição deve ser um objeto JSON.", None, 400

    clean_data = {}

    # 1. Título
    if "title" in data:
        title = data.get("title")
        if not title or not isinstance(title, str) or not title.strip():
            return False, "O título do desafio é obrigatório.", None, 400
        clean_title = title.strip()
        if len(clean_title) > 150:
            return False, "O título deve ter no máximo 150 caracteres.", None, 400
        clean_data["title"] = clean_title

    # 2. URL do Vídeo
    if "video_url" in data:
        video_url = data.get("video_url")
        if not video_url or not isinstance(video_url, str) or not video_url.strip():
            return False, "A URL do vídeo é obrigatória.", None, 400
        clean_video_url = video_url.strip()
        is_valid_url, video_id, url_err = VideoService.validate_video_url(clean_video_url)
        if not is_valid_url:
            return False, url_err or "URL do YouTube inválida ou ID do vídeo não encontrado.", None, 400
        clean_data["video_url"] = clean_video_url
        clean_data["youtube_video_id"] = video_id

    # 3. Intervalo de Tempo e Duração (Consistente com criação: 5 a 30 segundos, recomendado 10 a 15s - SCRUM-192)
    has_start = "start_time_seconds" in data or "start_time" in data
    has_end = "end_time_seconds" in data or "end_time" in data

    if has_start or has_end:
        default_start = current_challenge.start_time_seconds if current_challenge else 0
        default_end = current_challenge.end_time_seconds if current_challenge else 0

        raw_start = data.get("start_time_seconds", data.get("start_time", default_start))
        raw_end = data.get("end_time_seconds", data.get("end_time", default_end))

        try:
            start_time = int(raw_start)
            end_time = int(raw_end)
        except (ValueError, TypeError):
            return False, "Os tempos de início e fim devem ser números inteiros em segundos.", None, 400

        if start_time < 0:
            return False, "O tempo inicial não pode ser negativo.", None, 422

        if end_time <= start_time:
            return False, "O tempo final deve ser maior que o tempo inicial.", None, 422

        duration = end_time - start_time
        if duration < 5:
            return False, "A duração do clipe deve ser de no mínimo 5 segundos.", None, 422
        if duration > 30:
            return (
                False,
                "A duração do clipe deve ser de no máximo 30 segundos (clipes curtos recomendados de 10 a 15 segundos).",
                None,
                422,
            )

        clean_data["start_time_seconds"] = start_time
        clean_data["end_time_seconds"] = end_time

    # 4. Gabarito Oficial (transcript_official)
    has_transcript = "transcript_official" in data or "transcript" in data
    if has_transcript:
        transcript = data.get("transcript_official", data.get("transcript"))
        if not transcript or not isinstance(transcript, str) or not transcript.strip():
            return False, "A transcrição oficial (gabarito) é obrigatória.", None, 422
        clean_transcript = transcript.strip()
        if len(clean_transcript) > 500:
            return False, "O gabarito oficial deve ter no máximo 500 caracteres.", None, 422
        clean_data["transcript_official"] = clean_transcript

    # 5. Dificuldade (Checklist ponderado SCRUM-215 ou fallback legado)
    if "difficulty_criteria" in data and data.get("difficulty_criteria") is not None:
        ok_criteria, err_criteria, calc = DifficultyCalculatorService.validate_and_calculate(
            data.get("difficulty_criteria")
        )
        if not ok_criteria:
            return False, err_criteria, None, 400
        clean_data["difficulty"] = calc["difficulty"]
        clean_data["difficulty_criteria"] = calc["difficulty_criteria"]
        clean_data["difficulty_score"] = calc["difficulty_score"]
        clean_data["difficulty_level"] = calc["difficulty_level"]
    elif "difficulty" in data:
        difficulty = (data.get("difficulty") or "").strip().lower()
        if difficulty not in ("easy", "medium", "hard"):
            return False, "Nível de dificuldade inválido. Escolha entre: easy, medium ou hard.", None, 400
        legacy_calc = DifficultyCalculatorService.from_legacy_difficulty(difficulty)
        clean_data["difficulty"] = difficulty
        clean_data["difficulty_criteria"] = legacy_calc["difficulty_criteria"]
        clean_data["difficulty_score"] = legacy_calc["difficulty_score"]
        clean_data["difficulty_level"] = legacy_calc["difficulty_level"]

    # 6. Sotaque
    if "accent" in data:
        accent = (data.get("accent") or "").strip()
        if not accent:
            return False, "O sotaque é obrigatório.", None, 400
        if len(accent) > 50:
            return False, "O sotaque deve ter no máximo 50 caracteres.", None, 400
        clean_data["accent"] = accent

    # 7. Status Ativo / Inativo
    if "is_active" in data:
        clean_data["is_active"] = bool(data.get("is_active"))

    return True, None, clean_data, 200


def validate_submission_payload(data: Any, max_length: int = 500) -> Tuple[bool, Optional[str], Optional[str], int]:
    """
    Valida o payload de submissão de transcrição de desafio (SCRUM-109 / SCRUM-185):
    - Aceita a chave 'submitted_transcript' (ou 'transcript' como fallback).
    - Aplica .strip() nas extremidades.
    - Rejeita transcrição ausente, não-string, vazia ou contendo apenas espaços (HTTP 400).
    - Rejeita transcrição com tamanho superior a 500 caracteres (HTTP 422).
    Retorna (is_valid, error_message, clean_transcript, status_code).
    """
    if not isinstance(data, dict):
        return False, "Corpo da requisição deve ser um objeto JSON.", None, 400

    raw_transcript = data.get("submitted_transcript")
    if raw_transcript is None and "transcript" in data:
        raw_transcript = data.get("transcript")

    if raw_transcript is None or not isinstance(raw_transcript, str):
        return False, "A transcrição não pode estar vazia.", None, 400

    clean_transcript = raw_transcript.strip()
    if not clean_transcript:
        return False, "A transcrição não pode estar vazia.", None, 400

    if len(clean_transcript) > max_length:
        return (
            False,
            f"A transcrição deve ter no máximo {max_length} caracteres.",
            None,
            422,
        )

    return True, None, clean_transcript, 200


def validate_attempt_telemetry(data: Any) -> Tuple[bool, Optional[str], Optional[dict], int]:
    """
    Valida os campos opcionais de telemetria de uma tentativa (SCRUM-95 / SCRUM-198):
    - time_spent_seconds: opcional (None se ausente ou null). Se informado, deve ser inteiro >= 0.
    - replays_used: opcional (default 0 se ausente ou null). Se informado, deve ser inteiro >= 0.
    Valores negativos, booleanos ou não inteiros retornam HTTP 400 Bad Request.
    """
    if not isinstance(data, dict):
        return False, "Corpo da requisição deve ser um objeto JSON.", None, 400

    raw_time = data.get("time_spent_seconds")
    if raw_time is None:
        time_spent_seconds = None
    else:
        if isinstance(raw_time, bool) or not isinstance(raw_time, int) or raw_time < 0:
            return (
                False,
                "O tempo gasto (time_spent_seconds) deve ser um número inteiro não negativo.",
                None,
                400,
            )
        time_spent_seconds = raw_time

    raw_replays = data.get("replays_used")
    if raw_replays is None:
        replays_used = 0
    else:
        if isinstance(raw_replays, bool) or not isinstance(raw_replays, int) or raw_replays < 0:
            return (
                False,
                "O número de replays (replays_used) deve ser um número inteiro não negativo.",
                None,
                400,
            )
        replays_used = raw_replays

    return (
        True,
        None,
        {
            "time_spent_seconds": time_spent_seconds,
            "replays_used": replays_used,
        },
        200,
    )

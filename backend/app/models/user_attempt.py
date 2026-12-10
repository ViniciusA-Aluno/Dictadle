from datetime import datetime, timezone
from app.extensions import db
from app.services.datetime_utils import to_utc_isoformat


class UserAttempt(db.Model):
    """
    Entidade de Tentativa de Transcrição de Desafio (SCRUM-109 / SCRUM-185 / SCRUM-95 / SCRUM-197).
    Armazena o texto bruto submetido pelo estudante (já sem espaços nas extremidades),
    vinculando-o ao usuário e ao desafio, além da acurácia percentual e métricas completas
    de palavras, distância de edição, tempo gasto e número de replays utilizados.
    """
    __tablename__ = "user_attempts"

    id = db.Column(db.Integer, primary_key=True)
    user_id = db.Column(
        db.Integer,
        db.ForeignKey("users.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    challenge_id = db.Column(
        db.Integer,
        db.ForeignKey("challenges.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    submitted_transcript = db.Column(db.Text, nullable=False)
    accuracy_percentage = db.Column(db.Float, nullable=True, default=None)
    words_total = db.Column(db.Integer, nullable=False, default=0)
    words_correct = db.Column(db.Integer, nullable=False, default=0)
    edit_distance = db.Column(db.Integer, nullable=False, default=0)
    time_spent_seconds = db.Column(db.Integer, nullable=True, default=None)
    replays_used = db.Column(db.Integer, nullable=False, default=0)
    archived_at = db.Column(db.DateTime, nullable=True, default=None, index=True)
    created_at = db.Column(
        db.DateTime,
        default=lambda: datetime.now(timezone.utc),
        nullable=False,
    )

    user = db.relationship("User", backref=db.backref("attempts", lazy=True))
    challenge = db.relationship("Challenge", backref=db.backref("attempts", lazy=True))

    def __init__(self, **kwargs):
        super().__init__(**kwargs)
        if self.words_total is None:
            self.words_total = 0
        if self.words_correct is None:
            self.words_correct = 0
        if self.edit_distance is None:
            self.edit_distance = 0
        if self.replays_used is None:
            self.replays_used = 0
        if self.created_at is None:
            self.created_at = datetime.now(timezone.utc)

    def to_dict(self) -> dict:
        return {
            "id": self.id,
            "user_id": self.user_id,
            "challenge_id": self.challenge_id,
            "submitted_transcript": self.submitted_transcript,
            "accuracy_percentage": self.accuracy_percentage,
            "words_total": self.words_total,
            "words_correct": self.words_correct,
            "edit_distance": self.edit_distance,
            "time_spent_seconds": self.time_spent_seconds,
            "replays_used": self.replays_used,
            "archived_at": to_utc_isoformat(self.archived_at),
            "created_at": to_utc_isoformat(self.created_at),
        }

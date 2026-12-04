from datetime import datetime, timezone
from app.extensions import db


class AttemptWordError(db.Model):
    """
    Registro de palavras incorretas ou omitidas por tentativa de transcrição (SCRUM-119 / SCRUM-209).
    Permite agregar e ranquear as palavras em inglês em que o estudante apresenta maior dificuldade.
    """
    __tablename__ = "attempt_word_errors"
    __table_args__ = (
        db.Index("ix_attempt_word_errors_user_word", "user_id", "expected_word"),
    )

    id = db.Column(db.Integer, primary_key=True)
    attempt_id = db.Column(
        db.Integer,
        db.ForeignKey("user_attempts.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    user_id = db.Column(
        db.Integer,
        db.ForeignKey("users.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    expected_word = db.Column(db.String(120), nullable=False, index=True)
    submitted_word = db.Column(db.String(120), nullable=True, default=None)
    error_type = db.Column(db.String(20), nullable=False)  # "incorrect" | "missing"
    created_at = db.Column(
        db.DateTime,
        default=lambda: datetime.now(timezone.utc),
        nullable=False,
    )

    attempt = db.relationship(
        "UserAttempt",
        backref=db.backref("word_errors", lazy=True, cascade="all, delete-orphan"),
    )
    user = db.relationship(
        "User",
        backref=db.backref("word_errors", lazy=True),
    )

    def __init__(self, **kwargs):
        super().__init__(**kwargs)
        if self.created_at is None:
            self.created_at = datetime.now(timezone.utc)

    def to_dict(self) -> dict:
        return {
            "id": self.id,
            "attempt_id": self.attempt_id,
            "user_id": self.user_id,
            "expected_word": self.expected_word,
            "submitted_word": self.submitted_word,
            "error_type": self.error_type,
            "created_at": self.created_at.isoformat() if self.created_at else None,
        }

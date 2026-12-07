from app.routes.auth_routes import auth_bp
from app.routes.user_routes import user_bp
from app.routes.challenge_routes import challenge_bp
from app.routes.dashboard_routes import dashboard_bp
from app.routes.attempt_routes import attempt_bp

__all__ = ["auth_bp", "user_bp", "challenge_bp", "dashboard_bp", "attempt_bp"]

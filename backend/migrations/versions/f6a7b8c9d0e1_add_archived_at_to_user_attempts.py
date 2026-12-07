"""add archived_at soft delete column to user_attempts (SCRUM-103 / SCRUM-212)

Revision ID: f6a7b8c9d0e1
Revises: e5f6a7b8c9d0
Create Date: 2026-12-07 10:50:00.000000

"""
from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision = 'f6a7b8c9d0e1'
down_revision = 'e5f6a7b8c9d0'
branch_labels = None
depends_on = None


def upgrade():
    with op.batch_alter_table('user_attempts', schema=None) as batch_op:
        batch_op.add_column(sa.Column('archived_at', sa.DateTime(), nullable=True))
        batch_op.create_index(batch_op.f('ix_user_attempts_archived_at'), ['archived_at'], unique=False)


def downgrade():
    with op.batch_alter_table('user_attempts', schema=None) as batch_op:
        batch_op.drop_index(batch_op.f('ix_user_attempts_archived_at'))
        batch_op.drop_column('archived_at')

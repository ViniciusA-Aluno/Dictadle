"""add detailed attempt metrics to user_attempts (SCRUM-95 / SCRUM-197)

Revision ID: d4e5f6a7b8c9
Revises: c9d8e7f6a5b4
Create Date: 2026-12-03 11:55:00.000000

"""
from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision = 'd4e5f6a7b8c9'
down_revision = 'c9d8e7f6a5b4'
branch_labels = None
depends_on = None


def upgrade():
    with op.batch_alter_table('user_attempts', schema=None) as batch_op:
        batch_op.add_column(sa.Column('words_total', sa.Integer(), nullable=False, server_default='0'))
        batch_op.add_column(sa.Column('words_correct', sa.Integer(), nullable=False, server_default='0'))
        batch_op.add_column(sa.Column('edit_distance', sa.Integer(), nullable=False, server_default='0'))
        batch_op.add_column(sa.Column('time_spent_seconds', sa.Integer(), nullable=True))
        batch_op.add_column(sa.Column('replays_used', sa.Integer(), nullable=False, server_default='0'))


def downgrade():
    with op.batch_alter_table('user_attempts', schema=None) as batch_op:
        batch_op.drop_column('replays_used')
        batch_op.drop_column('time_spent_seconds')
        batch_op.drop_column('edit_distance')
        batch_op.drop_column('words_correct')
        batch_op.drop_column('words_total')

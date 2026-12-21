"""add weighted difficulty checklist columns to challenges (SCRUM-215 / SCRUM-223)

Revision ID: a7b8c9d0e1f2
Revises: f6a7b8c9d0e1
Create Date: 2026-12-21 10:02:00.000000

"""
from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision = 'a7b8c9d0e1f2'
down_revision = 'f6a7b8c9d0e1'
branch_labels = None
depends_on = None


def upgrade():
    with op.batch_alter_table('challenges', schema=None) as batch_op:
        batch_op.add_column(sa.Column('difficulty_criteria', sa.JSON(), nullable=False, server_default='[]'))
        batch_op.add_column(sa.Column('difficulty_score', sa.Integer(), nullable=False, server_default='0'))
        batch_op.add_column(sa.Column('difficulty_level', sa.Integer(), nullable=False, server_default='1'))


def downgrade():
    with op.batch_alter_table('challenges', schema=None) as batch_op:
        batch_op.drop_column('difficulty_level')
        batch_op.drop_column('difficulty_score')
        batch_op.drop_column('difficulty_criteria')

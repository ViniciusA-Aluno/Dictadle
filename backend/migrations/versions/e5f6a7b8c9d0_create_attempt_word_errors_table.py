"""create attempt_word_errors table (SCRUM-119 / SCRUM-209)

Revision ID: e5f6a7b8c9d0
Revises: d4e5f6a7b8c9
Create Date: 2026-12-04 10:10:00.000000

"""
from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision = 'e5f6a7b8c9d0'
down_revision = 'd4e5f6a7b8c9'
branch_labels = None
depends_on = None


def upgrade():
    op.create_table(
        'attempt_word_errors',
        sa.Column('id', sa.Integer(), nullable=False),
        sa.Column('attempt_id', sa.Integer(), nullable=False),
        sa.Column('user_id', sa.Integer(), nullable=False),
        sa.Column('expected_word', sa.String(length=120), nullable=False),
        sa.Column('submitted_word', sa.String(length=120), nullable=True),
        sa.Column('error_type', sa.String(length=20), nullable=False),
        sa.Column('created_at', sa.DateTime(), nullable=False),
        sa.ForeignKeyConstraint(['attempt_id'], ['user_attempts.id'], ondelete='CASCADE'),
        sa.ForeignKeyConstraint(['user_id'], ['users.id'], ondelete='CASCADE'),
        sa.PrimaryKeyConstraint('id'),
    )
    with op.batch_alter_table('attempt_word_errors', schema=None) as batch_op:
        batch_op.create_index(batch_op.f('ix_attempt_word_errors_attempt_id'), ['attempt_id'], unique=False)
        batch_op.create_index(batch_op.f('ix_attempt_word_errors_user_id'), ['user_id'], unique=False)
        batch_op.create_index(batch_op.f('ix_attempt_word_errors_expected_word'), ['expected_word'], unique=False)
        batch_op.create_index('ix_attempt_word_errors_user_word', ['user_id', 'expected_word'], unique=False)


def downgrade():
    with op.batch_alter_table('attempt_word_errors', schema=None) as batch_op:
        batch_op.drop_index('ix_attempt_word_errors_user_word')
        batch_op.drop_index(batch_op.f('ix_attempt_word_errors_expected_word'))
        batch_op.drop_index(batch_op.f('ix_attempt_word_errors_user_id'))
        batch_op.drop_index(batch_op.f('ix_attempt_word_errors_attempt_id'))
    op.drop_table('attempt_word_errors')

"""Add email action tokens table

Revision ID: 0101
Revises: 0100
Create Date: 2026-12-22 00:00:00.000000

Одноразовые токены для ссылок в письмах (подтверждение почты, смена
email, сброс пароля). В БД хранится только SHA-256 хеш токена.
"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = '0101'
down_revision: Union[str, None] = '0100'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.create_table(
        'email_action_tokens',
        sa.Column('created_at', sa.DateTime(timezone=True), nullable=True),
        sa.Column('updated_at', sa.DateTime(timezone=True), nullable=True),
        sa.Column('id', sa.Integer(), nullable=False),
        sa.Column('user_id', sa.Integer(), nullable=False),
        sa.Column('action', sa.String(length=32), nullable=False),
        sa.Column('token_hash', sa.String(length=64), nullable=False),
        sa.Column('new_email', sa.Text(), nullable=True),
        sa.Column('expires_at', sa.DateTime(timezone=True), nullable=False),
        sa.Column('used_at', sa.DateTime(timezone=True), nullable=True),
        sa.ForeignKeyConstraint(
            ['user_id'],
            ['users.id'],
            ondelete='CASCADE',
        ),
        sa.PrimaryKeyConstraint('id'),
    )
    op.create_index(
        'ix_email_action_tokens_user_id',
        'email_action_tokens',
        ['user_id'],
    )
    op.create_index(
        'ix_email_action_tokens_action',
        'email_action_tokens',
        ['action'],
    )
    op.create_index(
        'ix_email_action_tokens_token_hash',
        'email_action_tokens',
        ['token_hash'],
        unique=True,
    )


def downgrade() -> None:
    op.drop_index(
        'ix_email_action_tokens_token_hash',
        table_name='email_action_tokens',
    )
    op.drop_index(
        'ix_email_action_tokens_action',
        table_name='email_action_tokens',
    )
    op.drop_index(
        'ix_email_action_tokens_user_id',
        table_name='email_action_tokens',
    )
    op.drop_table('email_action_tokens')

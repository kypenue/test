"""Websocket team messages perf: index on created_at + ON DELETE CASCADE

Revision ID: 0089
Revises: 0088
Create Date: 2026-08-20 00:00:00.000000

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = '0089'
down_revision: Union[str, None] = '0088'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    # NB: имя FK-констрейнта сгенерировано Postgres автоматически при
    # создании таблицы в 0082 (не задавалось явно). Если на проде оно
    # отличается от 'websocket_team_message_deliveries_message_id_fkey',
    # проверьте перед прогоном:
    #   SELECT conname FROM pg_constraint
    #   WHERE conrelid = 'websocket_team_message_deliveries'::regclass
    #     AND contype = 'f';
    op.create_index(
        'ix_websocket_team_messages_created_at',
        'websocket_team_messages',
        ['created_at'],
    )

    op.drop_constraint(
        'websocket_team_message_deliveries_message_id_fkey',
        'websocket_team_message_deliveries',
        type_='foreignkey',
    )
    op.create_foreign_key(
        'websocket_team_message_deliveries_message_id_fkey',
        'websocket_team_message_deliveries',
        'websocket_team_messages',
        ['message_id'],
        ['id'],
        ondelete='CASCADE',
    )


def downgrade() -> None:
    op.drop_constraint(
        'websocket_team_message_deliveries_message_id_fkey',
        'websocket_team_message_deliveries',
        type_='foreignkey',
    )
    op.create_foreign_key(
        'websocket_team_message_deliveries_message_id_fkey',
        'websocket_team_message_deliveries',
        'websocket_team_messages',
        ['message_id'],
        ['id'],
    )

    op.drop_index(
        'ix_websocket_team_messages_created_at',
        table_name='websocket_team_messages',
    )

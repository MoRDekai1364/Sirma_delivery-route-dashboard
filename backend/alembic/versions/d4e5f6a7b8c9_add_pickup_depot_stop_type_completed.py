"""add pickup_depot_id, stop_type, completed

Revision ID: d4e5f6a7b8c9
Revises: c3d4e5f6a7b8
Create Date: 2026-08-28 00:00:00.000000

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


revision: str = 'd4e5f6a7b8c9'
down_revision: Union[str, None] = 'c3d4e5f6a7b8'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.add_column('orders', sa.Column('pickup_depot_id', sa.Integer(), nullable=True))
    op.create_foreign_key(
        'fk_orders_pickup_depot_id_depots',
        'orders', 'depots',
        ['pickup_depot_id'], ['id']
    )

    op.add_column('route_stops', sa.Column('stop_type', sa.String(), nullable=False, server_default='delivery'))
    op.add_column('route_stops', sa.Column('completed', sa.Boolean(), nullable=False, server_default=sa.false()))


def downgrade() -> None:
    op.drop_column('route_stops', 'completed')
    op.drop_column('route_stops', 'stop_type')

    op.drop_constraint('fk_orders_pickup_depot_id_depots', 'orders', type_='foreignkey')
    op.drop_column('orders', 'pickup_depot_id')

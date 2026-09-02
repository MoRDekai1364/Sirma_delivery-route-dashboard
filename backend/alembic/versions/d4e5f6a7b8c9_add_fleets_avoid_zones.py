"""add fleets, avoid_zones, vehicle fleet_id, migrate van type

Revision ID: d4e5f6a7b8c9
Revises: c3d4e5f6a7b8
Create Date: 2026-09-02 00:00:00.000000

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


revision: str = 'd4e5f6a7b8c9'
down_revision: Union[str, None] = 'c3d4e5f6a7b8'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    from sqlalchemy import inspect
    bind = op.get_bind()

    if not inspect(bind).has_table("fleets"):
        op.create_table(
            'fleets',
            sa.Column('id', sa.Integer(), nullable=False),
            sa.Column('name', sa.String(), nullable=False),
            sa.PrimaryKeyConstraint('id'),
        )
        op.create_index(op.f('ix_fleets_id'), 'fleets', ['id'], unique=False)

    if not inspect(bind).has_table("avoid_zones"):
        op.create_table(
            'avoid_zones',
            sa.Column('id', sa.Integer(), nullable=False),
            sa.Column('name', sa.String(), nullable=True),
            sa.Column('shape', sa.String(), nullable=False),
            sa.Column('cx', sa.Float(), nullable=True),
            sa.Column('cy', sa.Float(), nullable=True),
            sa.Column('radius', sa.Float(), nullable=True),
            sa.Column('x_min', sa.Float(), nullable=True),
            sa.Column('y_min', sa.Float(), nullable=True),
            sa.Column('x_max', sa.Float(), nullable=True),
            sa.Column('y_max', sa.Float(), nullable=True),
            sa.Column('active', sa.Boolean(), nullable=True),
            sa.PrimaryKeyConstraint('id'),
        )
        op.create_index(op.f('ix_avoid_zones_id'), 'avoid_zones', ['id'], unique=False)

    columns = [c['name'] for c in inspect(bind).get_columns('vehicles')]
    if 'fleet_id' not in columns:
        op.add_column('vehicles', sa.Column('fleet_id', sa.Integer(), nullable=True))
        op.create_foreign_key('fk_vehicles_fleet_id', 'vehicles', 'fleets', ['fleet_id'], ['id'])

    op.execute("UPDATE vehicles SET vehicle_type = 'large_van' WHERE vehicle_type = 'van'")
    op.execute("UPDATE vehicles SET vehicle_type = 'small_van' WHERE vehicle_type IS NULL")


def downgrade() -> None:
    op.drop_constraint('fk_vehicles_fleet_id', 'vehicles', type_='foreignkey')
    op.drop_column('vehicles', 'fleet_id')
    op.drop_index(op.f('ix_avoid_zones_id'), table_name='avoid_zones')
    op.drop_table('avoid_zones')
    op.drop_index(op.f('ix_fleets_id'), table_name='fleets')
    op.drop_table('fleets')
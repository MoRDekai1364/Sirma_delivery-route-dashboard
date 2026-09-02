"""unique constraint on vehicle name

Revision ID: e5f6a7b8c9d0
Revises: d4e5f6a7b8c9
Create Date: 2026-09-02 00:00:00.000000

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


revision: str = 'e5f6a7b8c9d0'
down_revision: Union[str, None] = 'd4e5f6a7b8c9'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    from sqlalchemy import inspect
    bind = op.get_bind()

    dupe_rows = bind.execute(sa.text(
        "SELECT name, array_agg(id ORDER BY id) AS ids FROM vehicles GROUP BY name HAVING count(*) > 1"
    )).fetchall()
    for row in dupe_rows:
        ids = row.ids
        for offset, vehicle_id in enumerate(ids[1:], start=1):
            bind.execute(
                sa.text("UPDATE vehicles SET name = name || :suffix WHERE id = :id"),
                {"suffix": f" ({offset + 1})", "id": vehicle_id},
            )

    existing_constraints = [c['name'] for c in inspect(bind).get_unique_constraints('vehicles')]
    if 'uq_vehicles_name' not in existing_constraints:
        op.create_unique_constraint('uq_vehicles_name', 'vehicles', ['name'])


def downgrade() -> None:
    op.drop_constraint('uq_vehicles_name', 'vehicles', type_='unique')
"""Complete v2 schema: all models and seat.category_id

Revision ID: 040e255d01c1
Revises: fedd94638877
Create Date: 2026-07-04 01:39:07.219286

"""
from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision = '040e255d01c1'
down_revision = 'fedd94638877'
branch_labels = None
depends_on = None


def upgrade() -> None:
    # NOTE: this revision originally re-ran the customers/users/index
    # changes that 'fedd94638877' already applies, causing
    # "duplicate column name: email" on upgrade. Those duplicate ops
    # have been removed. What was ALSO missing (despite the docstring
    # "all models"): none of the five v2 tables were ever actually
    # created by any migration. This revision now creates them, plus
    # seats.category_id and its FK, matching app/models/*.py exactly.

    op.create_table('employees',
        sa.Column('id', sa.Integer(), nullable=False),
        sa.Column('name', sa.String(length=255), nullable=False),
        sa.Column('employee_id', sa.String(length=50), nullable=False),
        sa.Column('role', sa.String(length=50), nullable=False),
        sa.Column('hourly_rate', sa.Float(), nullable=False),
        sa.Column('phone', sa.String(length=50), nullable=True),
        sa.Column('active', sa.Boolean(), nullable=False),
        sa.Column('pin_hash', sa.String(length=255), nullable=False),
        sa.Column('created_at', sa.DateTime(timezone=True), nullable=False),
        sa.PrimaryKeyConstraint('id'),
        sa.UniqueConstraint('employee_id'),
    )

    op.create_table('seat_categories',
        sa.Column('id', sa.Integer(), nullable=False),
        sa.Column('name', sa.String(length=100), nullable=False),
        sa.Column('description', sa.String(length=255), nullable=True),
        sa.Column('base_rate', sa.Integer(), nullable=False),
        sa.Column('rate_multiplier', sa.Float(), nullable=False),
        sa.PrimaryKeyConstraint('id'),
    )

    op.create_table('shifts',
        sa.Column('id', sa.Integer(), nullable=False),
        sa.Column('employee_id', sa.Integer(), nullable=False),
        sa.Column('clock_in', sa.DateTime(timezone=True), nullable=False),
        sa.Column('clock_out', sa.DateTime(timezone=True), nullable=True),
        sa.Column('hours_worked', sa.Float(), nullable=True),
        sa.Column('pay', sa.Float(), nullable=True),
        sa.Column('created_at', sa.DateTime(timezone=True), nullable=False),
        sa.ForeignKeyConstraint(['employee_id'], ['employees.id'], ),
        sa.PrimaryKeyConstraint('id'),
    )

    op.create_table('pricing_overrides',
        sa.Column('id', sa.Integer(), nullable=False),
        sa.Column('seat_id', sa.Integer(), nullable=True),
        sa.Column('new_rate_per_minute', sa.Integer(), nullable=False),
        sa.Column('description', sa.String(length=255), nullable=True),
        sa.Column('start_time', sa.DateTime(timezone=True), nullable=False),
        sa.Column('end_time', sa.DateTime(timezone=True), nullable=True),
        sa.Column('created_at', sa.DateTime(timezone=True), nullable=False),
        sa.ForeignKeyConstraint(['seat_id'], ['seats.id'], ),
        sa.PrimaryKeyConstraint('id'),
    )

    op.create_table('fnb_orders',
        sa.Column('id', sa.Integer(), nullable=False),
        sa.Column('customer_id', sa.Integer(), nullable=False),
        sa.Column('session_id', sa.Integer(), nullable=True),
        sa.Column('seat_id', sa.Integer(), nullable=True),
        sa.Column('items', sa.Text(), nullable=False),
        sa.Column('total', sa.Float(), nullable=False),
        sa.Column('payment_mode', sa.String(length=20), nullable=False),
        sa.Column('status', sa.String(length=20), nullable=False),
        sa.Column('created_at', sa.DateTime(timezone=True), nullable=False),
        sa.ForeignKeyConstraint(['customer_id'], ['customers.id'], ),
        sa.ForeignKeyConstraint(['seat_id'], ['seats.id'], ),
        sa.ForeignKeyConstraint(['session_id'], ['sessions.id'], ),
        sa.PrimaryKeyConstraint('id'),
    )

    # SQLite can't do ADD COLUMN + ADD CONSTRAINT (foreign key) via plain
    # ALTER TABLE — batch mode rebuilds the table to add both together.
    with op.batch_alter_table('seats', schema=None) as batch_op:
        batch_op.add_column(sa.Column('category_id', sa.Integer(), nullable=True))
        batch_op.create_foreign_key(
            'fk_seats_category_id_seat_categories',
            'seat_categories', ['category_id'], ['id']
        )


def downgrade() -> None:
    with op.batch_alter_table('seats', schema=None) as batch_op:
        batch_op.drop_constraint('fk_seats_category_id_seat_categories', type_='foreignkey')
        batch_op.drop_column('category_id')

    op.drop_table('fnb_orders')
    op.drop_table('pricing_overrides')
    op.drop_table('shifts')
    op.drop_table('seat_categories')
    op.drop_table('employees')

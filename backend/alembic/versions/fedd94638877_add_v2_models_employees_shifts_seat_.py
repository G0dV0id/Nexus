"""Add v2 models: employees, shifts, seat_categories, fnb_orders, pricing_overrides, updated_customers

Revision ID: fedd94638877
Revises: 001
Create Date: 2026-07-03 23:35:27.863503

"""
from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision = 'fedd94638877'
down_revision = '001'
branch_labels = None
depends_on = None


def upgrade() -> None:
    # SQLite can't ALTER a column's type or drop a column outside of
    # "batch mode" (it rebuilds the table under the hood). Wrap all
    # customers-table changes in one batch block.
    with op.batch_alter_table('customers', schema=None) as batch_op:
        batch_op.add_column(sa.Column('email', sa.String(length=255), nullable=True))
        batch_op.add_column(sa.Column('dob', sa.String(length=10), nullable=True))
        # NOT NULL columns need a server_default — SQLite refuses to add a
        # NOT NULL column with no default. Values match Customer model defaults.
        batch_op.add_column(sa.Column('total_playtime_hrs', sa.Float(), nullable=False, server_default='0'))
        batch_op.add_column(sa.Column('total_spend', sa.Float(), nullable=False, server_default='0'))
        batch_op.add_column(sa.Column('total_visits', sa.Integer(), nullable=False, server_default='0'))
        batch_op.add_column(sa.Column('total_orders', sa.Integer(), nullable=False, server_default='0'))
        batch_op.add_column(sa.Column('last_visit', sa.String(length=50), nullable=True))
        batch_op.add_column(sa.Column('average_session_length', sa.Float(), nullable=False, server_default='0'))
        batch_op.add_column(sa.Column('membership_tier', sa.String(length=20), nullable=False, server_default='bronze'))
        batch_op.add_column(sa.Column('custom_tags', sa.Text(), nullable=True))
        batch_op.add_column(sa.Column('notes', sa.Text(), nullable=True))
        batch_op.add_column(sa.Column('banned', sa.Boolean(), nullable=False, server_default=sa.false()))
        batch_op.add_column(sa.Column('ban_reason', sa.Text(), nullable=True))
        batch_op.add_column(sa.Column('is_walk_in', sa.Boolean(), nullable=False, server_default=sa.true()))
        batch_op.drop_column('total_hours')

    op.create_index('ix_sessions_status_start_time', 'sessions', ['status', 'start_time'], unique=False)

    with op.batch_alter_table('users', schema=None) as batch_op:
        batch_op.alter_column(
            'role',
            existing_type=sa.VARCHAR(length=7),
            type_=sa.Enum('admin', 'cashier', 'employee', name='user_role'),
            existing_nullable=False,
        )


def downgrade() -> None:
    with op.batch_alter_table('users', schema=None) as batch_op:
        batch_op.alter_column(
            'role',
            existing_type=sa.Enum('admin', 'cashier', 'employee', name='user_role'),
            type_=sa.VARCHAR(length=7),
            existing_nullable=False,
        )

    op.drop_index('ix_sessions_status_start_time', table_name='sessions')

    with op.batch_alter_table('customers', schema=None) as batch_op:
        batch_op.add_column(sa.Column('total_hours', sa.INTEGER(), nullable=False, server_default='0'))
        batch_op.drop_column('is_walk_in')
        batch_op.drop_column('ban_reason')
        batch_op.drop_column('banned')
        batch_op.drop_column('notes')
        batch_op.drop_column('custom_tags')
        batch_op.drop_column('membership_tier')
        batch_op.drop_column('average_session_length')
        batch_op.drop_column('last_visit')
        batch_op.drop_column('total_orders')
        batch_op.drop_column('total_visits')
        batch_op.drop_column('total_spend')
        batch_op.drop_column('total_playtime_hrs')
        batch_op.drop_column('dob')
        batch_op.drop_column('email')
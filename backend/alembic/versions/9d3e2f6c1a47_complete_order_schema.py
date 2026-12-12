"""complete order schema

Revision ID: 9d3e2f6c1a47
Revises: 56abfe0de298
"""
from alembic import op
import sqlalchemy as sa


revision = "9d3e2f6c1a47"
down_revision = "56abfe0de298"
branch_labels = None
depends_on = None


def upgrade() -> None:
    with op.batch_alter_table("carts") as batch_op:
        batch_op.add_column(sa.Column("coupon_id", sa.Integer(), nullable=True))
        batch_op.create_foreign_key(
            "fk_carts_coupon_id_coupons",
            "coupons",
            ["coupon_id"],
            ["id"],
            ondelete="SET NULL",
        )
    op.add_column("orders", sa.Column("cancellation_reason", sa.String(length=300), nullable=True))
    op.create_table(
        "order_status_events",
        sa.Column("id", sa.Integer(), nullable=False),
        sa.Column("order_id", sa.Integer(), nullable=False),
        sa.Column("actor_user_id", sa.Integer(), nullable=True),
        sa.Column("status", sa.String(length=32), nullable=False),
        sa.Column("note", sa.String(length=300), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.text("(CURRENT_TIMESTAMP)"), nullable=False),
        sa.ForeignKeyConstraint(["actor_user_id"], ["users.id"], ondelete="SET NULL"),
        sa.ForeignKeyConstraint(["order_id"], ["orders.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index("ix_order_status_events_order_id", "order_status_events", ["order_id"], unique=False)


def downgrade() -> None:
    raise RuntimeError("This migration is forward-only to protect production data.")

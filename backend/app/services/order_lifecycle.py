from app.models import Order, OrderStatusEvent


def record_status(order: Order, status: str, actor_user_id: int | None, note: str | None = None) -> None:
    order.status = status
    order.status_history.append(OrderStatusEvent(
        status=status,
        actor_user_id=actor_user_id,
        note=note,
    ))


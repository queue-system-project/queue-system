"""Dzienne liczniki paneli obliczane z zapisów, bez modyfikowania kolejki."""
from sqlalchemy import select, func

from app.models.queue import QueueEntry
from app.models.visit import Visit
from app.models.catalog import Service
from app.core.business_time import day_bounds
from app.models.users import User
from app.schemas.queue import QueueResponse


async def appointments(db, institution_id, day, limit, offset, employee_id=None):
    # Nazwiska udostępnia wyłącznie chroniony odczyt personelu, bez prywatnych kontaktów.
    query = (select(QueueEntry, User.first_name, User.last_name, Service.name, Visit.id)
             .join(User, User.id == QueueEntry.client_id).join(Service, Service.id == QueueEntry.service_id)
             .outerjoin(Visit, Visit.queue_entry_id == QueueEntry.id)
             .where(QueueEntry.institution_id == institution_id, QueueEntry.queue_date == day))
    if employee_id is not None:
        query = query.where(QueueEntry.employee_id == employee_id)
    rows = (await db.execute(query.order_by(QueueEntry.scheduled_at, QueueEntry.created_at, QueueEntry.id)
                            .limit(limit).offset(offset))).all()
    return [{**{field: getattr(entry, field, None) for field in QueueResponse.model_fields}, "client_first_name": first,
             "client_last_name": last, "service_name": name, "visit_id": visit_id}
            for entry, first, last, name, visit_id in rows]


async def day_summary(db, institution_id, day, employee_id=None):
    filters = [QueueEntry.institution_id == institution_id, QueueEntry.queue_date == day]
    if employee_id is not None:
        filters.append(QueueEntry.employee_id == employee_id)
    rows = await db.execute(select(QueueEntry.status, func.count(QueueEntry.id))
                            .where(*filters).group_by(QueueEntry.status))
    counts = {status: 0 for status in
              ("waiting", "confirmed", "in_service", "done", "missed", "skipped", "cancelled")}
    counts.update(dict(rows.all()))
    # Unikalni klienci nie są tym samym co liczba zapisów na różne usługi.
    clients = await db.scalar(select(func.count(func.distinct(QueueEntry.client_id))).where(*filters))
    start, end = day_bounds(day)
    visit_filters = [Service.institution_id == institution_id,
                     Visit.actual_start >= start, Visit.actual_start < end, Visit.status == "done"]
    if employee_id is not None:
        visit_filters.append(Visit.employee_id == employee_id)
    averages = (await db.execute(select(func.avg(Visit.actual_duration), func.avg(Visit.delay_duration))
                 .join(Service, Service.id == Visit.service_id).where(*visit_filters))).one()
    return {
        "status_counts": counts,
        "entries_total": sum(counts.values()),
        "clients_total": clients or 0,
        "active_queue": sum(counts[key] for key in ("waiting", "confirmed", "in_service")),
        "average_visit_minutes": round(float(averages[0]), 2) if averages[0] is not None else None,
        "average_delay_minutes": round(float(averages[1]), 2) if averages[1] is not None else None,
    }

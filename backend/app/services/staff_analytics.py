"""Rzeczywiste rozpoczęcia wizyt, obciążenie personelu i pojemność kolejek."""
from collections import Counter
from datetime import datetime, timezone
from sqlalchemy import select
from app.core.business_time import day_bounds, ZONE, ZONE_NAME
from app.models.catalog import Service
from app.models.employees import Employee, EmployeeService
from app.models.users import User
from app.models.visit import Visit
from app.models.queue import QueueEntry
from app.services.calendar import load_calendar
from app.services.reports import occupied_seconds


async def analytics(db, institution_id, day, employee_id=None, now=None):
    now = now or datetime.utcnow()
    start, end = day_bounds(day)
    services = list((await db.scalars(select(Service).where(Service.institution_id == institution_id)
                                      .order_by(Service.name, Service.id))).all())
    staff_query = select(Employee, User).join(User, User.id == Employee.user_id).where(
        Employee.institution_id == institution_id)
    entry_query = select(QueueEntry).where(QueueEntry.institution_id == institution_id, QueueEntry.queue_date == day)
    visit_query = select(Visit).join(Service, Service.id == Visit.service_id).where(
        Service.institution_id == institution_id, Visit.actual_start < end,
        (Visit.actual_end.is_(None) | (Visit.actual_end >= start)))
    if employee_id is None:
        # Usunięty pracownik zachowuje historię, ale nie należy już do zestawienia instytucji.
        staff_query = staff_query.where(Employee.employee_status == "active", User.is_active.is_(True))
    else:
        staff_query = staff_query.where(Employee.id == employee_id)
        entry_query = entry_query.where(QueueEntry.employee_id == employee_id)
        visit_query = visit_query.where(Visit.employee_id == employee_id)
    staff = (await db.execute(staff_query.order_by(Employee.id))).all()
    entries = list((await db.scalars(entry_query)).all())
    visits = list((await db.scalars(visit_query)).all())
    calendar = await load_calendar(db, institution_id)
    providers = set((await db.scalars(select(EmployeeService.employee_id).join(Service, Service.id == EmployeeService.service_id)
                                    .where(Service.institution_id == institution_id))).all())
    # Grupujemy po lokalnej godzinie. Przy jesiennej zmianie czasu dwa wystąpienia
    # godziny 02:00 trafiają do tego samego koszyka, bez utraty wizyt.
    started = [visit for visit in visits if start <= visit.actual_start < end]
    hourly = Counter(visit.actual_start.replace(tzinfo=timezone.utc).astimezone(ZONE).hour for visit in started)
    hourly_rows = [{"hour": f"{hour:02d}:00", "visits_started": hourly[hour]} for hour in range(24)]
    employee_rows = []
    for employee, user in staff:
        own = [visit for visit in visits if visit.employee_id == employee.id]
        done = [visit for visit in started if visit.employee_id == employee.id and visit.status == "done"]
        durations = [visit.actual_duration for visit in done if visit.actual_duration is not None]
        intervals = calendar.intervals(day, employee.id)
        configured = calendar.enabled or employee.id in calendar.employees
        elapsed = sum(max(0, (min(b, now) - a).total_seconds()) for a, b in intervals) if configured else None
        busy = sum(occupied_seconds(own, a, min(b, now), now) for a, b in intervals if a < now) if configured else None
        employee_rows.append({
            "employee_id": employee.id, "first_name": user.first_name, "last_name": user.last_name,
            "room": employee.room, "completed": len(done),
            "confirmed": sum(e.status == "confirmed" and e.employee_id == employee.id for e in entries),
            "active_queue": sum(e.status in ("waiting", "confirmed", "in_service") and e.employee_id == employee.id for e in entries),
            "average_visit_minutes": round(sum(durations) / len(durations), 2) if durations else None,
            "work_minutes": round(busy / 60, 2) if busy is not None else None,
            "idle_minutes": round(max(0, elapsed - busy) / 60, 2) if elapsed is not None else None,
            "shift_active": employee.employee_status == "active" and user.is_active and employee.id in providers
                and configured and any(a <= now < b for a, b in intervals),
        })
    cards = []
    # Pojemność jest wspólna dla usługi, nigdy mnożona przez liczbę pracowników.
    # Panel pojedynczego pracownika nie pokazuje pozostałej pojemności całej usługi.
    for service in services:
        own = [e for e in entries if e.service_id == service.id]
        counts = Counter(e.status for e in own)
        active = sum(counts[s] for s in ("waiting", "confirmed", "in_service"))
        cards.append({"service_id": service.id, "name": service.name, "is_active": service.is_active,
                      "status_counts": dict(counts), "active_queue": active,
                      "queue_capacity_remaining": max(0, service.max_queue_length - active)
                          if employee_id is None and service.is_active and service.max_queue_length is not None else None,
                      "max_delay_minutes": max((e.delay_time or 0 for e in own), default=0)})
    return {"institution_id": institution_id, "employee_id": employee_id, "date": day, "timezone": ZONE_NAME,
            "visits_started_by_hour": hourly_rows, "employees": employee_rows, "services": cards}

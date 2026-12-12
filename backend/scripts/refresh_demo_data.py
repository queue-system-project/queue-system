"""Local-only rolling QAST fixtures. Run from backend: python scripts/refresh_demo_data.py."""
import argparse
import asyncio
import logging
import os
import sys
from collections import Counter, defaultdict
from datetime import datetime, timedelta, timezone
from pathlib import Path
from uuid import NAMESPACE_URL, uuid5

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))
from dotenv import load_dotenv
load_dotenv(ROOT / '.env')

DOMAIN = '@queue-demo-v2.example'
ACTIVE = ('waiting', 'confirmed', 'in_service')
LIVE_NOTE = '[DEMO rolling v2] Wizyta demonstracyjna.'
LIVE_TARGET = 4  # per service, subject to real available time and staff
LIVE_STAFF_TARGET = 5
LOG = logging.getLogger('uvicorn.error')


def guard():
    from sqlalchemy.engine import make_url
    if os.getenv('DEMO_MODE', '').lower() not in ('1', 'true'):
        raise RuntimeError('Set DEMO_MODE=true in the local backend .env')
    url = make_url(os.environ['DATABASE_URL'])
    if url.get_backend_name() != 'postgresql' or url.host not in ('localhost', '127.0.0.1', '::1') or url.database not in ('queue_system', 'queue_system_demo'):
        raise RuntimeError('Demo refresh is restricted to local queue_system / queue_system_demo')


def key(*parts):
    return uuid5(NAMESPACE_URL, 'qast-rolling-v1:' + ':'.join(map(str, parts)))


def utcnow():
    return datetime.now(timezone.utc).replace(tzinfo=None)


def overlaps(a, b, spans):
    return any(a < d and c < b for c, d in spans)


async def refresh(dry_run=False):
    guard()
    from sqlalchemy import select, text
    from app.database.connection import SessionLocal
    from app.core.business_time import business_date, day_bounds, ZONE_NAME
    from app.models.catalog import Institution, Service
    from app.models.users import User
    from app.models.employees import Employee, EmployeeService
    from app.models.queue import QueueEntry
    from app.models.visit import Visit
    from app.models.slots import ServiceSlot
    from app.models.day_closure import DayClosure
    from app.models.reports import DailyReport
    from app.models.queue_history import QueueLengthSnapshot
    from app.models.notifications import Notification
    from app.services.calendar import load_calendar
    from app.services.reports import average, occupied_seconds, refresh_daily_report
    from app.services.queue_timing import recalculate
    from app.services.notifications import record_queue_length
    from app.services.realtime import changed

    now = utcnow()
    today = business_date(now)
    first, last = today - timedelta(days=30), today + timedelta(days=7)
    counts = Counter()
    async with SessionLocal.begin() as db:
        if not await db.scalar(text('SELECT pg_try_advisory_xact_lock(684231970)')):
            return {'busy': 1}
        people = list((await db.scalars(select(User).where(User.email.like('%' + DOMAIN), User.is_active.is_(True), User.is_verified.is_(True)).order_by(User.email))).all())
        clients = [u for u in people if u.role == 'client']
        demo_ids = {u.id for u in people}
        if not clients:
            raise RuntimeError('No verified demo clients; run the original seed on an empty demo database first')
        inst_ids = set((await db.scalars(select(Employee.institution_id).where(Employee.user_id.in_([u.id for u in people if u.role == 'admin']), Employee.employee_status == 'active'))).all())
        # Same lock order as API: institution, then service. Only demo-managed institutions.
        institutions = list((await db.scalars(select(Institution).where(Institution.id.in_(inst_ids), Institution.email.like('%' + DOMAIN), Institution.calendar_enabled.is_(True)).order_by(Institution.id).with_for_update())).all())
        inst_ids = {i.id for i in institutions}
        if not inst_ids:
            raise RuntimeError('No demo-managed institutions with a configured calendar')
        services = list((await db.scalars(select(Service).where(Service.institution_id.in_(inst_ids)).order_by(Service.id).with_for_update())).all())
        service_map = {s.id: s for s in services}
        entries = list((await db.scalars(select(QueueEntry).where(QueueEntry.queue_date.between(first, last)))).all())
        visits = list((await db.scalars(select(Visit).where(Visit.queue_entry_id.in_([q.id for q in entries])))).all()) if entries else []
        visits_by = {v.queue_entry_id: v for v in visits}
        ids = {q.id for q in entries}
        by_day = defaultdict(list)
        client_spans = defaultdict(list)
        staff_spans = defaultdict(list)
        uncertain = set()
        for q in entries:
            by_day[q.institution_id, q.queue_date].append(q)
            v = visits_by.get(q.id)
            a = (v.actual_start if v else None) or q.scheduled_at or q.estimated_start_at
            duration = (v.standard_duration if v else None) or getattr(service_map.get(q.service_id), 'standard_duration', None) or 60
            b = (v.actual_end if v else None) or (a + timedelta(minutes=max(1, duration)) if a else None)
            if q.status in ACTIVE and (not a or not q.employee_id):
                uncertain.add((q.institution_id, q.queue_date))
            if a and b and q.status not in ('cancelled', 'skipped', 'missed'):
                if q.employee_id:
                    staff_spans[q.employee_id, q.queue_date].append((a, b))
                client_spans[q.client_id, q.queue_date].append((a, b))
        # Unfinished visits from previous days must be resolved by a worker, not rewritten.
        busy_staff = set((await db.scalars(select(Visit.employee_id).where(Visit.status == 'in_service'))).all())
        touched = set()
        counts.update({'live_waiting': 0, 'live_confirmed': 0, 'live_in_service': 0, 'live_finished': 0})
        for institution in institutions:
            staff_all = list((await db.scalars(select(Employee).where(Employee.institution_id == institution.id))).all())
            if any(e.user_id not in demo_ids for e in staff_all):
                LOG.warning('Skipping institution with non-demo staff: %s', institution.name)
                continue
            staff = sorted([e for e in staff_all if e.employee_status == 'active' and any(u.id == e.user_id and u.role == 'employee' for u in people)], key=lambda e: str(e.id))
            if not staff:
                continue
            calendar = await load_calendar(db, institution.id)
            assignments = (await db.execute(select(EmployeeService.employee_id, EmployeeService.service_id).where(EmployeeService.employee_id.in_([e.id for e in staff])))).all()
            assigned = defaultdict(list)
            for eid, sid in assignments:
                s = service_map.get(sid)
                if s and s.is_active and s.institution_id == institution.id and s.standard_duration > 0:
                    assigned[eid].append(s)
            for values in assigned.values():
                values.sort(key=lambda s: str(s.id))
            closures = {r.day: r for r in (await db.scalars(select(DayClosure).where(DayClosure.institution_id == institution.id, DayClosure.day.between(first, last)))).all()}
            reports = {r.report_date: r for r in (await db.scalars(select(DailyReport).where(DailyReport.institution_id == institution.id, DailyReport.report_date.between(first, today)))).all()}
            slots = list((await db.scalars(select(ServiceSlot).where(ServiceSlot.employee_id.in_([e.id for e in staff]), ServiceSlot.slot_start >= day_bounds(first)[0], ServiceSlot.slot_start < day_bounds(last + timedelta(days=1))[0]))).all())
            reserved = defaultdict(list)
            for slot in slots:
                reserved[slot.employee_id, business_date(slot.slot_start)].append((slot.slot_start, slot.slot_end))
            # Only finish synthetic visits started by this version, never native/manual visits.
            # Keep their scheduled duration and use the native report updater after closure.
            for v in visits:
                q = next((entry for entry in by_day.get((institution.id, business_date(v.actual_start)), []) if entry.id == v.queue_entry_id), None) if v.actual_start else None
                if (q is None or q.client_id not in demo_ids or q.status != 'in_service'
                        or v.status != 'in_service' or q.client_note != LIVE_NOTE
                        or v.id != key(q.id, 'live-visit') or q.employee_id != v.employee_id
                        or not v.standard_duration or v.actual_end is not None):
                    continue
                end = v.actual_start + timedelta(minutes=v.standard_duration)
                if end > now:
                    continue
                v.actual_end = end; v.actual_duration = v.standard_duration
                v.delay_duration = 0; v.status = 'done'; v.updated_at = now
                q.status = 'done'; q.queue_position = None; q.updated_at = now
                q.estimated_wait_time = None; q.estimated_start_at = None
                counts['live_finished'] += 1
                touched.add((q.service_id, q.queue_date))
                db.add(Notification(id=key(q.id, 'finished-notice'), user_id=q.client_id, title='Wizyta zakończona', message=f'[DEMO] {institution.name} — wizyta zakończona', is_read=False, created_at=now, event_key=f'demo-rolling-finished:{q.id}'))
                changed(db, f'service:{q.service_id}', f'user:{q.client_id}')
                if q.queue_date in closures:
                    await db.flush()
                    await refresh_daily_report(db, institution.id, q.queue_date, now)
            await db.flush()
            busy_staff = set((await db.scalars(select(Visit.employee_id).where(Visit.status == 'in_service'))).all())
            for offset in range((last-first).days + 1):
                day = first + timedelta(days=offset)
                existing = by_day[institution.id, day]
                # Never add records to a day with real clients or a completed native report.
                if any(q.client_id not in demo_ids for q in existing) or (day < today and reports.get(day) and reports[day].payload and existing):
                    if day == today: LOG.info('Live skipped (non-demo clients): %s', institution.name)
                    continue
                if not calendar.intervals(day) or (institution.id, day) in uncertain:
                    if day == today: LOG.info('Live skipped (no hours or unassigned active entry): %s', institution.name)
                    continue
                if day > today and day in closures:
                    continue
                added = []
                # Today's live data use a flexible search instead of the historical 75-minute grid.
                if day == today and day not in closures and any(a <= now < b for a,b in calendar.intervals(day)):
                    service_load = Counter(q.service_id for q in existing if q.status in ACTIVE)
                    staff_load = Counter(q.employee_id for q in existing if q.status in ACTIVE)
                    # No duplicate active client/service even across institutions in this transaction.
                    for employee in staff:
                        current_live = next((q for q in existing if q.employee_id == employee.id and q.status == 'in_service' and q.client_note == LIVE_NOTE and q.id in visits_by and visits_by[q.id].id == key(q.id, 'live-visit')), None)
                        if employee.id in busy_staff and current_live is None:
                            continue
                        options = assigned[employee.id]
                        if not options:
                            continue
                        for a,b in calendar.intervals(day, employee.id):
                            if not a <= now < b:
                                continue
                            cursor = now
                            if current_live is not None:
                                v = visits_by[current_live.id]
                                cursor = max(now, v.actual_start + timedelta(minutes=v.standard_duration) + timedelta(minutes=1))
                            while staff_load[employee.id] < LIVE_STAFF_TARGET and cursor < b:
                                eligible = sorted((s for s in options if service_load[s.id] < min(LIVE_TARGET, s.max_queue_length if s.max_queue_length is not None else LIVE_TARGET)), key=lambda s: (service_load[s.id], s.standard_duration, str(s.id)))
                                if not eligible:
                                    break
                                placed = False
                                for svc in eligible:
                                    duration = svc.standard_duration
                                    # Start one actual synthetic visit only if the employee is free now.
                                    live = (cursor == now and staff_load[employee.id] == 0 and employee.id not in busy_staff)
                                    start = cursor if live else max(cursor, now + timedelta(minutes=5))
                                    end = start + timedelta(minutes=duration)
                                    if end > b or overlaps(start, end, staff_spans[employee.id, day]) or overlaps(start, end, reserved[employee.id, day]):
                                        continue
                                    active_clients = {q.client_id for rows in by_day.values() for q in rows if q.queue_date == day and q.status in ACTIVE and (q.service_id == svc.id or q.status == 'in_service')}
                                    client = next((c for c in sorted(clients, key=lambda c: (sum(q.client_id == c.id and q.status in ACTIVE for q in existing), str(c.id))) if c.id not in active_clients and not overlaps(start, end, client_spans[c.id, day])), None)
                                    if client is None:
                                        continue
                                    qid = key('live-v2', institution.id, employee.id, day, start.isoformat(), svc.id, client.id)
                                    if qid in ids:
                                        continue
                                    status = 'in_service' if live else ('confirmed' if not any(q.service_id == svc.id and q.status == 'confirmed' for q in existing) else 'waiting')
                                    q = QueueEntry(id=qid, institution_id=institution.id, service_id=svc.id, client_id=client.id, employee_id=employee.id, queue_date=day, scheduled_at=start, initial_estimated_start_at=start, estimated_start_at=start, estimated_wait_time=max(0, int((start-now).total_seconds()/60)), delay_time=0, status=status, created_at=now, updated_at=now, client_note=LIVE_NOTE, confirmed_at=now if status != 'waiting' else None, arrival_time=start if status != 'waiting' else None)
                                    db.add(q); ids.add(qid); existing.append(q); added.append(q)
                                    if live:
                                        v = Visit(id=key(qid, 'live-visit'), queue_entry_id=qid, client_id=client.id, employee_id=employee.id, service_id=svc.id, planned_start=start, actual_start=start, standard_duration=duration, status='in_service', created_at=now, updated_at=now)
                                        db.add(v); visits_by[qid] = v; busy_staff.add(employee.id)
                                        counts['visits'] += 1
                                    counts['queue_entries'] += 1; counts['live_' + status] += 1
                                    service_load[svc.id] += 1; staff_load[employee.id] += 1
                                    staff_spans[employee.id, day].append((start,end)); client_spans[client.id, day].append((start,end))
                                    touched.add((svc.id, day))
                                    db.add(Notification(id=key(qid, 'notice'), user_id=client.id, title='Wizyta demonstracyjna', message=f'[DEMO] {institution.name} — {svc.name}, {day}', is_read=False, created_at=now, event_key=f'demo-rolling:{qid}'))
                                    cursor = end + timedelta(minutes=1); placed = True
                                    break
                                if not placed:
                                    cursor += timedelta(minutes=5)
                for ei, employee in enumerate(staff):
                    options = assigned[employee.id]
                    if not options or (day == today and employee.id in busy_staff):
                        continue
                    for a, b in calendar.intervals(day, employee.id):
                        # A fixed 75-minute grid with variable visit durations; no overlapping appointments.
                        start = a + timedelta(minutes=15)
                        while start < b:
                            index = int((start-a).total_seconds() // (75*60))
                            s = options[(index + ei + day.toordinal()) % len(options)]
                            duration = s.standard_duration
                            finish = start + timedelta(minutes=duration + 12)
                            qid = key(institution.id, employee.id, day, start.isoformat())
                            if finish > b or (day in closures and finish > closures[day].closed_at) or qid in ids or overlaps(start, finish, staff_spans[employee.id, day]) or overlaps(start, finish, reserved[employee.id, day]):
                                start += timedelta(minutes=75); continue
                            past = finish <= now
                            # Leave free slots for manual testing. Never create an already late active entry.
                            if not past and (day <= today or day in closures or start < now + timedelta(minutes=25) or index % 3 == 2):
                                start += timedelta(minutes=75); continue
                            if not past and (s.max_queue_length is not None and sum(q.service_id == s.id and q.status in ACTIVE for q in existing) >= s.max_queue_length):
                                start += timedelta(minutes=75); continue
                            n = (day.toordinal()*7 + ei*9 + index*3 + institution.id.int) % len(clients)
                            client = next((clients[(n+j)%len(clients)] for j in range(len(clients)) if not overlaps(start, finish, client_spans[clients[(n+j)%len(clients)].id, day]) and not any(q.client_id == clients[(n+j)%len(clients)].id and q.service_id == s.id and q.status in ACTIVE for q in existing)), None)
                            if client is None:
                                start += timedelta(minutes=75); continue
                            roll = qid.int % 12
                            status = ('cancelled' if roll == 0 else 'missed' if roll == 1 else 'skipped' if roll == 2 else 'done') if past else 'waiting'
                            created = min(now, start - timedelta(days=1))
                            q = QueueEntry(id=qid, institution_id=institution.id, service_id=s.id, client_id=client.id, employee_id=employee.id, queue_date=day, scheduled_at=start, initial_estimated_start_at=start, estimated_start_at=start if not past else None, estimated_wait_time=None, delay_time=0, status=status, created_at=created, updated_at=min(now, finish), client_note='[DEMO] Proszę o informację przed wizytą.' if roll % 3 == 0 else '[DEMO] Wizyta demonstracyjna.', cancellation_reason='demo_cancelled' if status == 'cancelled' else None, missed_at=start if status == 'missed' else None)
                            db.add(q); ids.add(qid); existing.append(q); added.append(q); counts['queue_entries'] += 1
                            if status == 'done':
                                delay = qid.int % 8
                                actual = max(1, duration + qid.int % 9 - 4)
                                v = Visit(id=key(qid, 'visit'), queue_entry_id=qid, client_id=client.id, employee_id=employee.id, service_id=s.id, planned_start=start, actual_start=start + timedelta(minutes=delay), actual_end=start + timedelta(minutes=delay+actual), standard_duration=duration, actual_duration=actual, delay_duration=delay, status='done', created_at=start, updated_at=start + timedelta(minutes=delay+actual))
                                db.add(v); visits_by[qid] = v; counts['visits'] += 1
                            staff_spans[employee.id, day].append((start, finish)); client_spans[client.id, day].append((start, finish))
                            if not past:
                                touched.add((s.id, day))
                            if today - timedelta(days=2) <= day <= today + timedelta(days=2):
                                title = {'waiting': 'Zaplanowana wizyta', 'done': 'Wizyta zakończona', 'cancelled': 'Wizyta anulowana', 'missed': 'Nieobecność na wizycie', 'skipped': 'Wizyta pominięta'}[status]
                                db.add(Notification(id=key(qid, 'notice'), user_id=client.id, title=title, message=f'[DEMO] {institution.name} — {s.name}, {day}', is_read=past, created_at=min(now, finish), event_key=f'demo-rolling:{qid}'))
                            start += timedelta(minutes=75)
                if day == today:
                    LOG.info('Live %s: %s%s', institution.name, dict(Counter(q.status for q in existing if q.status in ACTIVE)), ' (closed)' if day in closures else '')
                await db.flush()
                # Historical samples derived from synthetic entries, not random unrelated numbers.
                if day <= today and added:
                    for sid in {q.service_id for q in added}:
                        if await db.scalar(select(QueueLengthSnapshot.id).where(QueueLengthSnapshot.service_id == sid, QueueLengthSnapshot.queue_date == day).limit(1)):
                            continue
                        events = Counter()
                        for q in added:
                            if q.service_id == sid and q.scheduled_at and q.status not in ACTIVE and q.scheduled_at <= now:
                                end = q.scheduled_at
                                events[end - timedelta(minutes=20)] += 1; events[end] -= 1
                        length = 0
                        for at, delta in sorted(events.items()):
                            if delta:
                                length += delta
                                db.add(QueueLengthSnapshot(id=key(sid, day, at), institution_id=institution.id, service_id=sid, queue_date=day, queue_length=length, recorded_at=at)); counts['snapshots'] += 1
                # The actual report API reads payload, not just legacy scalar columns.
                if (day < today or day in closures) and day <= today and existing and not any(q.status in ACTIVE for q in existing) and (added or not reports.get(day) or not reports[day].payload):
                    end = max(b for _, b in calendar.intervals(day))
                    closure = closures.get(day)
                    if not closure:
                        closure = DayClosure(institution_id=institution.id, day=day, closed_at=end, cancelled_count=0); db.add(closure)
                    report = reports.get(day)
                    if not report:
                        report = DailyReport(id=key(institution.id, day, 'report'), institution_id=institution.id, report_date=day, created_at=end); db.add(report)
                    own_visits = [visits_by[q.id] for q in existing if q.id in visits_by]
                    done = [v for v in own_visits if v.status == 'done']
                    states = Counter(q.status for q in existing)
                    planned = {}; employees = {}
                    for e in staff_all:
                        intervals = calendar.intervals(day, e.id) if e.id in assigned and e.employee_status == 'active' else []
                        if intervals: planned[str(e.id)] = [[a.isoformat(), b.isoformat()] for a,b in intervals]
                        own = [v for v in own_visits if v.employee_id == e.id]
                        completed = [v for v in own if v.status == 'done']
                        idle = sum(max(0,(min(b,closure.closed_at)-a).total_seconds()-occupied_seconds(own,a,min(b,closure.closed_at),now)) for a,b in intervals if a < closure.closed_at)/60 if intervals else None
                        employees[str(e.id)] = {'clients_served':len(completed),'average_visit_minutes':average([v.actual_duration for v in completed if v.actual_duration is not None]),'idle_minutes':round(idle,2) if idle is not None else None}
                    av = average([v.actual_duration for v in done if v.actual_duration is not None]); delay = average([v.delay_duration for v in done if v.delay_duration is not None])
                    report.payload = {'timezone':ZONE_NAME,'status_counts':dict(sorted(states.items())),'total_entries':len(existing),'visits_started':len(own_visits),'average_visit_minutes':av,'average_delay_minutes':delay,'employees':employees,'working_intervals':planned}
                    report.total_visits=len(existing); report.average_visit_time=round(av or 0); report.average_delay=round(delay or 0); report.finalized=True; report.updated_at=now
                    for state in ('done','cancelled','missed','skipped'): setattr(report,state+'_visits',states[state])
                    idle = [e['idle_minutes'] for e in employees.values() if e['idle_minutes'] is not None]; report.total_idle_time=round(sum(idle)) if idle else None
                    counts['reports'] += 1
        await db.flush()
        for sid, day in sorted(touched, key=lambda x:(str(x[0]),x[1])):
            rows = await recalculate(db, service_map[sid], now=now, queue_date=day)
            if day == today:
                sample = rows[0] if rows else next((q for q in by_day[service_map[sid].institution_id, day] if q.service_id == sid), None)
                if sample is not None:
                    await record_queue_length(db, sample)
            changed(db, f'service:{sid}', *(f'user:{q.client_id}' for q in rows))
        await db.flush()
        if dry_run:
            await db.rollback()
    return dict(counts)


async def run(interval=300, immediate=False):
    if not immediate:
        await asyncio.sleep(interval)
    while True:
        try:
            LOG.info('Demo refresh: %s', await refresh())
        except Exception as exc:
            LOG.error('Demo refresh failed (%s)', type(exc).__name__)
        await asyncio.sleep(interval)


if __name__ == '__main__':
    logging.basicConfig(level=logging.INFO)
    parser = argparse.ArgumentParser()
    parser.add_argument('--watch', action='store_true', help='Refresh every 5 minutes')
    parser.add_argument('--dry-run', action='store_true', help='Validate inserts and rollback the transaction')
    args = parser.parse_args()
    if args.watch and args.dry_run:
        parser.error('--watch and --dry-run cannot be combined')
    if args.watch:
        guard(); asyncio.run(run(immediate=True))
    else:
        print(asyncio.run(refresh(dry_run=args.dry_run)))

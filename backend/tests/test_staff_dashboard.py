"""Zakres instytucji, dzień warszawski i dane paneli personelu."""
import asyncio
from datetime import timedelta
from uuid import uuid4

from app.core.business_time import business_date, day_bounds
from app.models.employees import Employee
from app.models.queue import QueueEntry
from app.models.visit import Visit


def test_memberships_are_own_active_and_allow_multiple_institutions(env):
    path = "/api/employees/me"
    assert env.client.get(path).status_code == 401
    assert env.client.get(path, headers=env.headers("alice")).status_code == 403
    async def prepare():
        async with env.sessions.begin() as db:
            db.add(Employee(user_id=env.ids["staff"], institution_id=env.ids["other_institution"], employee_status="active"))
            db.add(Employee(user_id=env.ids["staff"], institution_id=env.ids["institution"], employee_status="inactive"))
    asyncio.run(prepare())
    result = env.client.get(path, headers=env.headers("staff"))
    assert result.status_code == 200, result.text
    rows = result.json()["memberships"]
    assert len(rows) == 2
    assert {r["institution_id"] for r in rows} == {str(env.ids[k]) for k in ("institution", "other_institution")}
    assert str(env.ids["other_employee"]) not in {r["employee_id"] for r in rows}
    assert env.client.get(path, headers=env.headers("admin")).json()["role"] == "admin"
    async def disable():
        async with env.sessions.begin() as db:
            (await db.get(Employee, env.ids["admin_employee"])).employee_status = "inactive"
    asyncio.run(disable())
    assert env.client.get(path, headers=env.headers("admin")).json()["memberships"] == []


def test_dashboard_permissions_and_inactive_membership(env):
    employee = f"/api/employees/{env.ids['employee']}/dashboard"
    admin = f"/api/institutions/{env.ids['institution']}/dashboard"
    for path in (employee, admin):
        assert env.client.get(path).status_code == 401
        for who in ("alice", "outsider"):
            assert env.client.get(path, headers=env.headers(who)).status_code == 403
    assert env.client.get(admin, headers=env.headers("staff")).status_code == 403
    assert env.client.get(employee, headers=env.headers("staff")).status_code == 200
    assert env.client.get(employee, headers=env.headers("admin")).status_code == 200
    foreign = f"/api/employees/{env.ids['other_employee']}/dashboard"
    assert env.client.get(foreign, headers=env.headers("admin")).status_code == 403
    async def disable():
        async with env.sessions.begin() as db:
            (await db.get(Employee, env.ids["employee"])).employee_status = "inactive"
            (await db.get(Employee, env.ids["admin_employee"])).employee_status = "inactive"
    asyncio.run(disable())
    assert env.client.get(employee, headers=env.headers("staff")).status_code == 403
    assert env.client.get(admin, headers=env.headers("admin")).status_code == 403


def test_daily_counts_current_visit_and_warsaw_boundaries(env):
    day = business_date()
    start, end = day_bounds(day)
    current_id = uuid4()
    async def prepare():
        async with env.sessions.begin() as db:
            for selected, status, worker, client in (
                (day, "confirmed", "employee", "alice"),
                (day, "done", "employee", "alice"),
                (day, "missed", "employee", "bob"),
                (day, "waiting", "admin_employee", "bob"),
                (day + timedelta(days=1), "waiting", "employee", "alice"),
                (day - timedelta(days=1), "skipped", "employee", "alice"),
            ):
                db.add(QueueEntry(institution_id=env.ids["institution"], service_id=env.ids["service"],
                    client_id=env.ids[client], employee_id=env.ids[worker], queue_date=selected, status=status))
            for moment, duration in ((start - timedelta(seconds=1), 999), (start, 10), (end - timedelta(seconds=1), 20), (end, 999)):
                db.add(Visit(queue_entry_id=uuid4(), client_id=env.ids["alice"], employee_id=env.ids["employee"],
                    service_id=env.ids["service"], status="done", actual_start=moment, actual_duration=duration, delay_duration=2))
            db.add(Visit(id=current_id, queue_entry_id=uuid4(), client_id=env.ids["bob"], employee_id=env.ids["employee"],
                service_id=env.ids["service"], status="in_service", actual_start=start - timedelta(minutes=1)))
    asyncio.run(prepare())
    path = f"/api/employees/{env.ids['employee']}/dashboard"
    result = env.client.get(path, headers=env.headers("staff"))
    assert result.status_code == 200, result.text
    data = result.json()
    assert data["date"] == day.isoformat() and data["timezone"] == "Europe/Warsaw"
    assert data["entries_total"] == 3 and data["clients_total"] == 2
    assert data["active_queue"] == 1 and data["status_counts"]["missed"] == 1
    assert data["average_visit_minutes"] == 15 and data["average_delay_minutes"] == 2
    assert data["current_visit"]["id"] == str(current_id)
    assert data["current_visit"]["actual_start"].endswith("Z")
    past = env.client.get(path, params={"day": (day-timedelta(days=1)).isoformat()}, headers=env.headers("staff")).json()
    assert past["entries_total"] == 1 and past["current_visit"] is None
    data = env.client.get(f"/api/institutions/{env.ids['institution']}/dashboard", headers=env.headers("admin")).json()
    assert data["entries_total"] == 4 and data["active_queue"] == 2 and data["waiting"] == 1
    assert data["services"] == 1 and data["employees"] == 2
    assert env.client.get(path, params={"day": "bad"}, headers=env.headers("staff")).status_code == 422


def test_empty_dashboard_has_zero_counts_and_no_fabricated_averages(env):
    result = env.client.get(f"/api/employees/{env.ids['employee']}/dashboard", headers=env.headers("staff"))
    data = result.json()
    assert data["entries_total"] == 0 and data["clients_total"] == 0
    assert all(value == 0 for value in data["status_counts"].values())
    assert data["average_visit_minutes"] is None and data["current_visit"] is None

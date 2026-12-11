"""Regresje CRUD, izolacji audytu i powiadomień paneli personelu."""
import asyncio
from datetime import timedelta, time
from uuid import uuid4
import pytest
from starlette.websockets import WebSocketDisconnect
from app.models.users import User
from app.models.employees import Employee
from app.models.calendar import InstitutionHours
from app.models.catalog import Institution, Service
from app.models.queue import QueueEntry
from app.models.visit import Visit
from app.core.audit import AuditLog
from app.core.business_time import business_date, day_bounds
from app.services.staff_analytics import analytics
from test_notifications import join


def test_audit_is_scoped_even_without_institution_filter(env):
    own, foreign, unknown = uuid4(), uuid4(), uuid4()
    async def seed():
        async with env.sessions.begin() as db:
            for ident, scope in ((own, env.ids['institution']), (foreign, env.ids['other_institution']), (unknown, None)):
                db.add(AuditLog(id=ident, admin_id=env.ids['admin'], institution_id=scope, action='test'))
    asyncio.run(seed())
    assert env.client.get('/api/audit-logs', headers=env.headers('staff')).status_code == 403
    rows = env.client.get('/api/audit-logs', headers=env.headers('admin')).json()
    assert [r['id'] for r in rows] == [str(own)]
    for ident in (foreign, unknown):
        assert env.client.get(f'/api/audit-logs/{ident}', headers=env.headers('admin')).status_code == 404
    assert env.client.get('/api/audit-logs', params={'institution_id': str(env.ids['other_institution'])}, headers=env.headers('admin')).status_code == 403
    async def revoke():
        async with env.sessions.begin() as db:
            (await db.get(Employee, env.ids['admin_employee'])).employee_status = 'inactive'
    asyncio.run(revoke())
    assert env.client.get('/api/audit-logs', headers=env.headers('admin')).json() == []


def test_institution_edit_and_employee_crud_are_scoped(env):
    base = f"/api/institutions/{env.ids['institution']}"
    for who in ('staff', 'outsider', 'alice'):
        assert env.client.patch(base, headers=env.headers(who), json={'name': 'New'}).status_code == 403
    assert env.client.patch(base, headers=env.headers('admin'), json={'name': None}).status_code == 422
    assert env.client.patch(base, headers=env.headers('admin'), json={'calendar_enabled': False}).status_code == 422
    result = env.client.patch(base, headers=env.headers('admin'), json={'name': 'New', 'address': 'Test'})
    assert result.status_code == 200 and result.json()['name'] == 'New'
    body = {'user_id': str(env.ids['bob']), 'institution_id': str(env.ids['institution']), 'service_ids': [str(env.ids['service'])], 'room': '102'}
    result = env.client.post('/api/employees', headers=env.headers('admin'), json=body)
    assert result.status_code == 201, result.text
    ident = result.json()['id']
    assert result.json()['room'] == '102'
    path = f'/api/employees/{ident}'
    assert env.client.put(path, headers=env.headers('outsider'), json={'employee_status': 'active', 'service_ids': []}).status_code == 403
    result = env.client.put(path, headers=env.headers('admin'), json={'employee_status': 'active', 'service_ids': []})
    assert result.json()['room'] == '102'
    result = env.client.put(path, headers=env.headers('admin'), json={'employee_status': 'active', 'service_ids': [], 'room': '103'})
    assert result.json()['room'] == '103'
    assert env.client.delete(path, headers=env.headers('admin')).status_code == 204
    assert env.client.get(path).json()['employee_status'] == 'inactive'
    logs = env.client.get('/api/audit-logs', headers=env.headers('admin')).json()
    assert len(logs) == 5


def test_assignment_endpoint_cannot_orphan_active_bookings(env):
    entry = join(env)
    async def assign():
        async with env.sessions.begin() as db:
            from uuid import UUID
            (await db.get(QueueEntry, UUID(entry['id']))).employee_id = env.ids['employee']
    asyncio.run(assign())
    path = f"/api/employees/{env.ids['employee']}/services"
    assert env.client.put(path, headers=env.headers('admin'), json={'service_ids': []}).status_code == 409
    assert env.client.put(path, headers=env.headers('outsider'), json={'service_ids': []}).status_code == 403
    assert env.client.get(path, headers=env.headers('staff')).json()[0]['id'] == str(env.ids['service'])


def test_employee_crud_cannot_remove_administrator_access(env):
    path = f"/api/employees/{env.ids['admin_employee']}"
    assert env.client.delete(path, headers=env.headers('admin')).status_code == 409
    assert env.client.put(path, headers=env.headers('admin'), json={'employee_status': 'inactive', 'service_ids': []}).status_code == 409
    assert env.client.get('/api/employees/me', headers=env.headers('admin')).json()['memberships']


@pytest.mark.parametrize('who,membership', [('staff', 'employee'), ('admin', 'admin_employee')])
def test_staff_socket_receives_changes_and_loses_revoked_access(env, who, membership):
    with env.client.websocket_connect(f"/ws/queue/{env.ids['service']}", headers=env.headers(who)) as ws:
        assert ws.receive_json()['data'] == []
        entry = join(env)
        assert ws.receive_json()['data'][0]['id'] == entry['id']
        response = env.client.post('/api/queue/cancel', headers=env.headers('alice'), json={
            'user_id': str(env.ids['alice']), 'queue_entry_id': entry['id']})
        assert response.status_code == 200
        assert ws.receive_json()['data'] == []
        async def revoke():
            async with env.sessions.begin() as db:
                (await db.get(Employee, env.ids[membership])).employee_status = 'inactive'
        env.client.portal.call(revoke)
        with pytest.raises(WebSocketDisconnect) as exc:
            ws.receive_json()
        assert exc.value.code == 1008


@pytest.mark.parametrize('who', ['staff', 'admin'])
def test_staff_socket_tracks_confirmation_start_and_end(env, who):
    with env.client.websocket_connect(f"/ws/queue/{env.ids['service']}", headers=env.headers(who)) as ws:
        ws.receive_json()
        entry = join(env)
        ws.receive_json()
        response = env.client.post('/api/queue/confirm', headers=env.headers('alice'), json={
            'user_id': str(env.ids['alice']), 'queue_entry_id': entry['id']})
        assert response.status_code == 200, response.text
        assert ws.receive_json()['data'][0]['status'] == 'confirmed'
        response = env.client.post('/api/visit/start', headers=env.headers('staff'), json={
            'employee_id': str(env.ids['employee']), 'queue_entry_id': entry['id']})
        assert response.status_code == 201, response.text
        visit_id = response.json()['id']
        assert ws.receive_json()['data'][0]['status'] == 'in_service'
        response = env.client.post('/api/visit/end', headers=env.headers('staff'), json={
            'employee_id': str(env.ids['employee']), 'visit_id': visit_id})
        assert response.status_code == 200, response.text
        assert ws.receive_json()['data'] == []


def test_holiday_crud_keeps_audit_scope_after_deletion(env):
    base = f"/api/institutions/{env.ids['institution']}/holidays"
    body = {'holiday_date': (business_date()+timedelta(days=5)).isoformat(), 'description': 'Przerwa'}
    assert env.client.post(base, headers=env.headers('outsider'), json=body).status_code == 403
    response = env.client.post(base, headers=env.headers('admin'), json=body)
    assert response.status_code == 201, response.text
    path = base+'/'+response.json()['id']
    body['description'] = 'Zmieniona przerwa'
    assert env.client.put(path, headers=env.headers('admin'), json=body).status_code == 200
    assert env.client.delete(path, headers=env.headers('admin')).status_code == 204
    assert env.client.get(base, headers=env.headers('admin')).json() == []
    rows = env.client.get('/api/audit-logs', headers=env.headers('admin')).json()
    assert {r['action'] for r in rows} == {'create_holiday', 'update_holiday', 'delete_holiday'}


def test_analytics_has_real_local_hours_work_time_and_shared_capacity(env):
    day = business_date()
    start, end = day_bounds(day)
    async def exercise():
        async with env.sessions.begin() as db:
            institution = await db.get(Institution, env.ids['institution'])
            institution.calendar_enabled = True
            db.add(InstitutionHours(institution_id=institution.id, day_of_week=day.weekday(), start_time=time(0), end_time=time(4)))
            db.add(Visit(queue_entry_id=uuid4(), employee_id=env.ids['employee'], service_id=env.ids['service'],
                client_id=env.ids['alice'], status='done', actual_start=start, actual_end=start+timedelta(minutes=30), actual_duration=30))
            db.add(QueueEntry(institution_id=institution.id, service_id=env.ids['service'], employee_id=env.ids['employee'],
                client_id=env.ids['alice'], queue_date=day, status='confirmed'))
            service = await db.get(Service, env.ids['service'])
            service.max_queue_length = 5
            await db.flush()
            data = await analytics(db, institution.id, day, now=start+timedelta(hours=1))
            row = next(e for e in data['employees'] if e['employee_id'] == env.ids['employee'])
            assert row['work_minutes'] == 30 and row['idle_minutes'] == 30
            assert row['completed'] == 1 and row['shift_active']
            assert data['visits_started_by_hour'][0]['visits_started'] == 1
            assert sum(e['visits_started'] for e in data['visits_started_by_hour']) == 1
            assert data['services'][0]['queue_capacity_remaining'] == 4
    asyncio.run(exercise())
    base = f"/api/institutions/{env.ids['institution']}/analytics"
    assert env.client.get(base, headers=env.headers('admin')).status_code == 200
    for who in ('staff', 'outsider', 'alice'):
        assert env.client.get(base, headers=env.headers(who)).status_code == 403
    path = f"/api/employees/{env.ids['employee']}/analytics"
    assert env.client.get(path, headers=env.headers('staff')).status_code == 200
    assert env.client.get(path, headers=env.headers('outsider')).status_code == 403


def test_removed_employee_leaves_institution_analytics_but_keeps_history(env):
    ident = str(env.ids['employee'])
    base = f"/api/institutions/{env.ids['institution']}/analytics"
    listed = lambda path: [row['employee_id'] for row in env.client.get(path, headers=env.headers('admin')).json()['employees']]
    assert ident in listed(base)
    assert env.client.delete(f'/api/employees/{ident}', headers=env.headers('admin')).status_code == 204
    assert ident not in listed(base)
    assert listed(f'/api/employees/{ident}/analytics') == [ident]


def test_client_times_are_marked_as_utc(env):
    from uuid import UUID
    from datetime import datetime
    entry = join(env)
    moment = datetime(2026, 12, 11, 7, 0)
    async def prepare():
        async with env.sessions.begin() as db:
            row = await db.get(QueueEntry, UUID(entry['id']))
            row.scheduled_at = row.estimated_start_at = moment
            db.add(Visit(queue_entry_id=row.id, service_id=row.service_id, employee_id=env.ids['employee'],
                client_id=row.client_id, status='done', actual_start=moment, actual_end=moment))
    asyncio.run(prepare())
    headers = env.headers('alice')
    active = env.client.get('/api/visit/appointments', headers=headers).json()[0]
    assert active['scheduled_at'] == active['estimated_start_at'] == '2026-12-11T07:00:00Z'
    assert active['confirmation_expires_at'] is None
    done = env.client.get('/api/visit/history', headers=headers).json()[0]
    assert done['actual_start'] == done['actual_end'] == '2026-12-11T07:00:00Z'


def test_appointment_cards_are_private_paginated_and_link_the_visit(env):
    from uuid import UUID
    entry = join(env)
    visit_id = uuid4()
    async def prepare():
        async with env.sessions.begin() as db:
            user = await db.get(User, env.ids['alice'])
            user.first_name, user.last_name = 'Anna', 'Testowa'
            row = await db.get(QueueEntry, UUID(entry['id']))
            row.employee_id = env.ids['employee']
            db.add(Visit(id=visit_id, queue_entry_id=row.id, service_id=row.service_id,
                employee_id=env.ids['employee'], client_id=row.client_id, status='done'))
    asyncio.run(prepare())
    paths = [(f"/api/employees/{env.ids['employee']}/appointments", 'staff'),
             (f"/api/institutions/{env.ids['institution']}/appointments", 'admin')]
    for path, who in paths:
        response = env.client.get(path, headers=env.headers(who))
        assert response.status_code == 200, response.text
        row = response.json()[0]
        assert row['client_first_name'] == 'Anna' and row['visit_id'] == str(visit_id)
        assert 'email' not in row and 'phone' not in row
        for key in ('estimated_start_at', 'confirmation_expires_at'):
            if row[key]:
                assert row[key].endswith('Z') and '+00:00' not in row[key]
        assert env.client.get(path, params={'offset': 1}, headers=env.headers(who)).json() == []
        assert env.client.get(path, params={'limit': 101}, headers=env.headers(who)).status_code == 422
        assert env.client.get(path, headers=env.headers('outsider')).status_code == 403
        assert env.client.get(path, headers=env.headers('alice')).status_code == 403
        assert env.client.get(path).status_code == 401

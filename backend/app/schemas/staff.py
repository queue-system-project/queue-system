"""Kontrakt paneli personelu i wyboru aktywnej instytucji."""
from datetime import date
from uuid import UUID
from pydantic import BaseModel, field_serializer
from app.schemas.visit import VisitResponse
from app.schemas.queue import QueueResponse


class MembershipResponse(BaseModel):
    employee_id: UUID
    institution_id: UUID
    institution_name: str
    room: str | None


class StaffContextResponse(BaseModel):
    user_id: UUID
    role: str
    memberships: list[MembershipResponse]


class DaySummaryResponse(BaseModel):
    date: date
    timezone: str
    institution_id: UUID
    status_counts: dict[str, int]
    entries_total: int
    clients_total: int
    active_queue: int
    average_visit_minutes: float | None
    average_delay_minutes: float | None


class CurrentVisitResponse(VisitResponse):
    # Baza zapisuje UTC bez strefy; jawny sufiks zapobiega przesunięciu na telefonie.
    @field_serializer("actual_start", "actual_end")
    def utc_timestamp(self, value):
        return value.isoformat() + "Z" if value else None


class EmployeeDashboardResponse(DaySummaryResponse):
    employee_id: UUID
    current_visit: CurrentVisitResponse | None


class AdminDashboardResponse(DaySummaryResponse):
    services: int
    employees: int
    waiting: int
    in_service: int


class HourlyVisitsResponse(BaseModel):
    hour: str
    visits_started: int


class EmployeeLoadResponse(BaseModel):
    employee_id: UUID
    first_name: str | None
    last_name: str | None
    room: str | None
    completed: int
    confirmed: int
    active_queue: int
    average_visit_minutes: float | None
    work_minutes: float | None
    idle_minutes: float | None
    shift_active: bool


class ServiceLoadResponse(BaseModel):
    service_id: UUID
    name: str
    is_active: bool
    status_counts: dict[str, int]
    active_queue: int
    queue_capacity_remaining: int | None
    max_delay_minutes: int


class StaffAnalyticsResponse(BaseModel):
    institution_id: UUID
    employee_id: UUID | None
    date: date
    timezone: str
    visits_started_by_hour: list[HourlyVisitsResponse]
    employees: list[EmployeeLoadResponse]
    services: list[ServiceLoadResponse]


class StaffAppointmentResponse(QueueResponse):
    client_first_name: str | None
    client_last_name: str | None
    service_name: str
    visit_id: UUID | None

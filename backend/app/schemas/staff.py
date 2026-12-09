"""Kontrakt paneli personelu i wyboru aktywnej instytucji."""
from datetime import date
from uuid import UUID
from pydantic import BaseModel, field_serializer
from app.schemas.visit import VisitResponse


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

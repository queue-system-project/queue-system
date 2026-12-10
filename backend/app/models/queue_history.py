"""Historia długości kolejki: jeden wiersz na każdą zmianę liczby oczekujących."""
import uuid
from datetime import datetime

from sqlalchemy import Column, Date, DateTime, ForeignKey, Index, Integer
from sqlalchemy.dialects.postgresql import UUID as PG_UUID

from app.database.connection import Base


class QueueLengthSnapshot(Base):
    __tablename__ = "queue_length_history"
    __table_args__ = (
        Index("ix_queue_length_history_service_day", "service_id", "queue_date", "recorded_at"),
        Index("ix_queue_length_history_institution_day", "institution_id", "queue_date"),
    )

    id = Column(PG_UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    institution_id = Column(PG_UUID(as_uuid=True), ForeignKey("institutions.id"), nullable=False)
    service_id = Column(PG_UUID(as_uuid=True), ForeignKey("services.id"), nullable=False)
    queue_date = Column(Date, nullable=False)
    # Liczba klientów oczekujących (waiting + confirmed), bez obsługiwanego teraz.
    queue_length = Column(Integer, nullable=False)
    recorded_at = Column(DateTime, nullable=False, default=datetime.utcnow)

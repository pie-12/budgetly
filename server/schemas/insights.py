from datetime import datetime
from typing import List, Optional
from pydantic import BaseModel


class AnomalyItem(BaseModel):
    category: str
    kind: str = "category_spike"
    current_total: float
    average: float
    z_score: float
    transaction_description: Optional[str] = None
    transaction_date: Optional[str] = None
    message: str
    message_vi: Optional[str] = None


class InsightsResponse(BaseModel):
    period_type: str = "weekly"
    month: str
    months_analysed: int
    week_start: Optional[str] = None
    week_end: Optional[str] = None
    previous_week_start: Optional[str] = None
    previous_week_end: Optional[str] = None
    current_week_total: float = 0.0
    previous_week_total: float = 0.0
    change_percentage: Optional[float] = None
    transactions_analysed: int = 0
    summary_vi: Optional[str] = None
    summary_en: Optional[str] = None
    source: str = "local"
    anomalies: List[AnomalyItem]
    generated_at: datetime

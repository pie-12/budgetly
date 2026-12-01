from datetime import datetime
from typing import List
from pydantic import BaseModel


class AnomalyItem(BaseModel):
    category: str
    current_total: float
    average: float
    z_score: float
    message: str


class InsightsResponse(BaseModel):
    month: str
    months_analysed: int
    anomalies: List[AnomalyItem]
    generated_at: datetime

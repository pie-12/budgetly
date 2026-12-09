from decimal import Decimal
from typing import List, Optional
from datetime import date
from pydantic import BaseModel

class CategoryBreakdownItem(BaseModel):
    name: str
    amount: Decimal
    percentage: float
    color: str
    icon: str

class AnalyticsSummaryResponse(BaseModel):
    total_balance: Decimal
    monthly_income: Decimal
    monthly_expense: Decimal
    monthly_budget: Decimal
    remaining_budget: Decimal
    category_breakdown: List[CategoryBreakdownItem]
    income_category_breakdown: List[CategoryBreakdownItem] = []

class TimeseriesPoint(BaseModel):
    period: str
    income: Decimal
    expense: Decimal

class TimeseriesResponse(BaseModel):
    granularity: str
    from_date: date
    to_date: date
    points: List[TimeseriesPoint]

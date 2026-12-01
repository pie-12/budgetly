from typing import Generic, TypeVar, Optional, Any
from pydantic import BaseModel

T = TypeVar("T")

class APIResponse(BaseModel, Generic[T]):
    success: bool = True
    data: Optional[T] = None
    message: str = "Operation completed successfully"
    # Optional pagination/aggregate metadata; additive so existing clients that
    # only read `data` keep working.
    meta: Optional[dict] = None

class ErrorDetail(BaseModel):
    code: str
    message: str
    details: Optional[Any] = None

class APIErrorResponse(BaseModel):
    success: bool = False
    error: ErrorDetail

from decimal import Decimal
from typing import Annotated

from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from pydantic import BaseModel, Field

from app.catalog import CATALOG
from app.pricing import QuoteValidationError, calculate_quotes


class DimensionsMm(BaseModel):
    length: Decimal = Field(gt=0)
    width: Decimal = Field(gt=0)
    height: Decimal = Field(gt=0)


class QuoteRequest(BaseModel):
    material: str
    quantity: Annotated[int, Field(gt=0)]
    dimensionsMm: DimensionsMm


app = FastAPI(title="CNC Instant Quote API", version="1.0.0")
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:4200", "http://127.0.0.1:4200"],
    allow_methods=["GET", "POST"],
    allow_headers=["Content-Type"],
)


@app.exception_handler(RequestValidationError)
async def request_validation_handler(_: Request, exception: RequestValidationError):
    errors = []
    for error in exception.errors():
        path = [str(part) for part in error["loc"] if part != "body"]
        field = ".".join(path) or "request"
        message = "Value must be greater than zero." if error["type"].endswith("_not_gt") else "Enter a valid value."
        errors.append({"field": field, "message": message})
    return JSONResponse(status_code=422, content={"errors": errors})


@app.exception_handler(QuoteValidationError)
async def quote_validation_handler(_: Request, exception: QuoteValidationError):
    return JSONResponse(
        status_code=422,
        content={"errors": [{"field": exception.field, "message": exception.message}]},
    )


@app.get("/api/catalog")
def get_catalog():
    return CATALOG


@app.post("/api/quotes")
def create_quote(configuration: QuoteRequest):
    return calculate_quotes(configuration.model_dump())
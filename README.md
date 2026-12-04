# CNC Instant Quote

A small full-stack order-entry application for CNC-machined parts. The FastAPI service owns catalogue data, validation, and all pricing calculations. The Angular client gathers a configuration, waits for a short pause in editing, and displays the returned lead-time options and selected breakdown.

## Requirements

- Python 3.11 or newer
- Node.js 18 or newer and npm

## Run the API

From the repository root, create and activate a virtual environment, then install the API dependencies:

```powershell
cd backend
py -3.11 -m venv .venv
.venv\Scripts\Activate.ps1
python -m pip install -r requirements.txt
python -m uvicorn app.main:app --reload
```

The API listens on `http://localhost:8000`. Interactive API documentation is at `http://localhost:8000/docs`.

## Run the frontend

In a second terminal, from the repository root:

```powershell
cd frontend
npm ci
npm start
```

Open `http://localhost:4200`. The Angular development server proxies `/api` requests to the FastAPI service on port 8000.

## Tests and build

Run the API tests from `backend`:

```powershell
cd backend
.venv\Scripts\Activate.ps1
python -m pytest tests -q
```

Run Angular unit tests and a production build from `frontend`:

```powershell
cd frontend
npm test -- --watch=false --browsers=ChromeHeadless
npm run build
```

## API contract

- `GET /api/catalog` returns the editable material, machining, discount, lead-time, and maximum-dimension catalogue.
- `POST /api/quotes` accepts `{ "material": "aluminium-6061", "quantity": 25, "dimensionsMm": { "length": 50, "width": 40, "height": 20 } }` and returns all lead-time options with their totals, unit prices, and line items.
- Invalid requests return HTTP 422 with `errors: [{ "field": "dimensionsMm.length", "message": "..." }]`.

The worked example returns a Standard total of `$338.00` and a unit price of `$13.52`.

## Approach and assumptions

- Catalogue values live in `backend/app/catalog.py`; the API is the single source of truth for prices and order validation.
- Material volume is the bounding-box volume in cm³, converted from mm³ by dividing by 1,000.
- Quantity discounts apply to material and per-part machining charges, not the per-order setup fee.
- Decimal arithmetic is used for pricing. Monetary line amounts, lead-time totals, and unit prices are rounded to cents using round-half-up.
- The lead-time multiplier applies to the complete pre-lead-time order amount, including setup. Expected delivery dates use calendar days from the browser's current local date.
- The client validates required, positive, whole-number quantity and catalogue size limits before requesting a quote. It waits 350 ms after edits and cancels superseded requests so stale results are not shown.
- No quote is persisted. Refresh starts from the sample configuration; browser-link persistence and the near-tier discount prompt were optional and are not included.

## Trade-offs and next steps

This is a deliberately small, in-memory implementation. For a production workflow, I would add structured logging and request IDs, centralize versioned catalogue data, add currency-safe serialization guarantees at the API boundary, and run browser-level tests against the live API in CI. The development proxy is intended for local use; deployment should serve the Angular build behind a configured reverse proxy or API gateway.
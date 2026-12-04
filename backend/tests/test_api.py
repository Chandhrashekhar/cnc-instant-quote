from fastapi.testclient import TestClient

from app.main import app


client = TestClient(app)


def test_catalog_is_available():
    response = client.get("/api/catalog")

    assert response.status_code == 200
    assert len(response.json()["materials"]) == 4
    assert response.json()["maxDimensionsMm"] == {"length": 400, "width": 400, "height": 150}


def test_quote_endpoint_returns_worked_example():
    response = client.post(
        "/api/quotes",
        json={
            "material": "aluminium-6061",
            "quantity": 25,
            "dimensionsMm": {"length": 50, "width": 40, "height": 20},
        },
    )

    assert response.status_code == 200
    standard = next(option for option in response.json()["quotes"] if option["code"] == "standard")
    assert standard["total"] == 338.0
    assert standard["unitPrice"] == 13.52


def test_invalid_fields_have_consistent_error_shape():
    response = client.post(
        "/api/quotes",
        json={
            "material": "unknown",
            "quantity": 0,
            "dimensionsMm": {"length": 0, "width": 10, "height": 10},
        },
    )

    assert response.status_code == 422
    assert {error["field"] for error in response.json()["errors"]} == {
        "quantity",
        "dimensionsMm.length",
    }


def test_unknown_material_is_reported_as_field_error():
    response = client.post(
        "/api/quotes",
        json={
            "material": "unknown",
            "quantity": 1,
            "dimensionsMm": {"length": 10, "width": 10, "height": 10},
        },
    )

    assert response.status_code == 422
    assert response.json()["errors"][0]["field"] == "material"
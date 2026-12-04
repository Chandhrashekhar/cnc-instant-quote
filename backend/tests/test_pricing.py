from decimal import Decimal

import pytest

from app.pricing import QuoteValidationError, calculate_quotes


def configuration(quantity=25, material="aluminium-6061", length=50, width=40, height=20):
    return {
        "material": material,
        "quantity": quantity,
        "dimensionsMm": {
            "length": Decimal(length),
            "width": Decimal(width),
            "height": Decimal(height),
        },
    }


def test_worked_example_and_lead_time_options():
    result = calculate_quotes(configuration())
    standard = next(option for option in result["quotes"] if option["code"] == "standard")

    assert result["volumeCm3"] == Decimal("40")
    assert standard["total"] == Decimal("338.00")
    assert standard["unitPrice"] == Decimal("13.52")
    assert [option["name"] for option in result["quotes"]] == ["Economy", "Standard", "Expedited"]


@pytest.mark.parametrize(
    ("quantity", "expected_discount"),
    [(1, None), (9, None), (10, "10%"), (99, "10%"), (100, "20%")],
)
def test_discount_tiers(quantity, expected_discount):
    result = calculate_quotes(configuration(quantity=quantity))
    standard = next(option for option in result["quotes"] if option["code"] == "standard")
    discount_lines = [line for line in standard["lines"] if "discount" in line["label"]]

    if expected_discount is None:
        assert discount_lines == []
    else:
        assert discount_lines[0]["label"].endswith(f"({expected_discount})")


@pytest.mark.parametrize(
    ("material", "dimensions", "field"),
    [
        ("unknown", {"length": Decimal(1), "width": Decimal(1), "height": Decimal(1)}, "material"),
        ("pom", {"length": Decimal(401), "width": Decimal(1), "height": Decimal(1)}, "dimensionsMm.length"),
        ("pom", {"length": Decimal(1), "width": Decimal(401), "height": Decimal(1)}, "dimensionsMm.width"),
        ("pom", {"length": Decimal(1), "width": Decimal(1), "height": Decimal(151)}, "dimensionsMm.height"),
    ],
)
def test_rejects_unknown_material_and_oversized_parts(material, dimensions, field):
    with pytest.raises(QuoteValidationError) as error:
        calculate_quotes({"material": material, "quantity": 1, "dimensionsMm": dimensions})

    assert error.value.field == field
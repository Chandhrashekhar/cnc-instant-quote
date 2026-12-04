from decimal import Decimal, ROUND_HALF_UP

from app.catalog import CATALOG


CENT = Decimal("0.01")


class QuoteValidationError(Exception):
    def __init__(self, field: str, message: str):
        self.field = field
        self.message = message
        super().__init__(message)


def money(amount: Decimal) -> Decimal:
    return amount.quantize(CENT, rounding=ROUND_HALF_UP)


def calculate_quotes(configuration: dict) -> dict:
    material = next(
        (item for item in CATALOG["materials"] if item["code"] == configuration["material"]),
        None,
    )
    if material is None:
        raise QuoteValidationError("material", "Choose a material from the catalogue.")

    quantity = configuration["quantity"]
    dimensions = configuration["dimensionsMm"]
    for dimension, maximum in CATALOG["maxDimensionsMm"].items():
        if dimensions[dimension] > maximum:
            raise QuoteValidationError(
                f"dimensionsMm.{dimension}",
                f"{dimension.title()} must be {maximum} mm or less.",
            )

    volume_cm3 = (
        dimensions["length"] * dimensions["width"] * dimensions["height"] / Decimal("1000")
    )
    material_per_part = volume_cm3 * material["costPerCm3"]
    machining_per_part = CATALOG["machining"]["costPerPart"]
    discount = next(
        tier["discountRate"]
        for tier in CATALOG["quantityDiscounts"]
        if quantity >= tier["minimumQuantity"]
        and (tier["maximumQuantity"] is None or quantity <= tier["maximumQuantity"])
    )

    material_amount = money(material_per_part * quantity)
    machining_amount = money(machining_per_part * quantity)
    discount_amount = money((material_per_part + machining_per_part) * quantity * discount)
    setup_fee = CATALOG["machining"]["setupFee"]
    before_lead_time = money(material_amount + machining_amount - discount_amount + setup_fee)

    quotes = []
    for lead_time in CATALOG["leadTimes"]:
        adjustment = money(before_lead_time * (lead_time["multiplier"] - Decimal("1")))
        total = money(before_lead_time + adjustment)
        lines = [
            {"label": f"Material ({material['name']})", "amount": material_amount},
            {"label": "CNC machining", "amount": machining_amount},
        ]
        if discount:
            lines.append({"label": f"Quantity discount ({discount * 100:.0f}%)", "amount": -discount_amount})
        lines.extend(
            [
                {"label": "Setup fee", "amount": setup_fee},
                {"label": f"{lead_time['name']} lead-time adjustment", "amount": adjustment},
            ]
        )
        quotes.append(
            {
                "code": lead_time["code"],
                "name": lead_time["name"],
                "multiplier": lead_time["multiplier"],
                "deliveryDays": lead_time["deliveryDays"],
                "total": total,
                "unitPrice": money(total / quantity),
                "lines": lines,
            }
        )

    return {
        "material": material["code"],
        "quantity": quantity,
        "volumeCm3": volume_cm3,
        "quotes": quotes,
    }
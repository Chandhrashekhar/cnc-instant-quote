from decimal import Decimal


CATALOG = {
    "materials": [
        {"code": "aluminium-6061", "name": "Aluminium 6061", "costPerCm3": Decimal("0.12")},
        {"code": "stainless-304", "name": "Stainless Steel 304", "costPerCm3": Decimal("0.30")},
        {"code": "brass-c360", "name": "Brass C360", "costPerCm3": Decimal("0.25")},
        {"code": "pom", "name": "POM (Delrin)", "costPerCm3": Decimal("0.06")},
    ],
    "maxDimensionsMm": {"length": 400, "width": 400, "height": 150},
    "machining": {"setupFee": Decimal("50.00"), "costPerPart": Decimal("8.00")},
    "quantityDiscounts": [
        {"minimumQuantity": 1, "maximumQuantity": 9, "discountRate": Decimal("0")},
        {"minimumQuantity": 10, "maximumQuantity": 99, "discountRate": Decimal("0.10")},
        {"minimumQuantity": 100, "maximumQuantity": None, "discountRate": Decimal("0.20")},
    ],
    "leadTimes": [
        {"code": "economy", "name": "Economy", "multiplier": Decimal("0.9"), "deliveryDays": 10},
        {"code": "standard", "name": "Standard", "multiplier": Decimal("1.0"), "deliveryDays": 5},
        {"code": "expedited", "name": "Expedited", "multiplier": Decimal("1.5"), "deliveryDays": 2},
    ],
}
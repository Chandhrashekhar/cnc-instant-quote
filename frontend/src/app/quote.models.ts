export interface QuoteMaterial {
  code: string;
  name: string;
  costPerCm3: number | string;
}

export interface QuoteCatalog {
  materials: QuoteMaterial[];
  maxDimensionsMm: { length: number; width: number; height: number };
}

export interface QuoteRequest {
  material: string;
  quantity: number;
  dimensionsMm: { length: number; width: number; height: number };
}

export interface QuoteLine {
  label: string;
  amount: number;
}

export interface QuoteOption {
  code: string;
  name: string;
  multiplier: number | string;
  deliveryDays: number;
  total: number;
  unitPrice: number;
  lines: QuoteLine[];
}

export interface QuoteResponse {
  material: string;
  quantity: number;
  volumeCm3: number | string;
  quotes: QuoteOption[];
}
import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { fakeAsync, tick } from '@angular/core/testing';
import { AppComponent } from './app.component';
import { QuoteCatalog, QuoteResponse } from './quote.models';

const catalog: QuoteCatalog = {
  materials: [
    { code: 'aluminium-6061', name: 'Aluminium 6061', costPerCm3: 0.12 },
    { code: 'stainless-304', name: 'Stainless Steel 304', costPerCm3: 0.3 },
    { code: 'brass-c360', name: 'Brass C360', costPerCm3: 0.25 },
    { code: 'pom', name: 'POM (Delrin)', costPerCm3: 0.06 },
  ],
  maxDimensionsMm: { length: 400, width: 400, height: 150 },
};

const quoteResponse: QuoteResponse = {
  material: 'aluminium-6061',
  quantity: 25,
  volumeCm3: 40,
  quotes: [
    { code: 'economy', name: 'Economy', multiplier: 0.9, deliveryDays: 10, total: 304.2, unitPrice: 12.17, lines: [{ label: 'Setup fee', amount: 50 }] },
    { code: 'standard', name: 'Standard', multiplier: 1, deliveryDays: 5, total: 338, unitPrice: 13.52, lines: [{ label: 'Setup fee', amount: 50 }, { label: 'Quantity discount (10%)', amount: -32 }] },
    { code: 'expedited', name: 'Expedited', multiplier: 1.5, deliveryDays: 2, total: 507, unitPrice: 20.28, lines: [{ label: 'Setup fee', amount: 50 }] },
  ],
};

describe('AppComponent', () => {
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [AppComponent],
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify({ ignoreCancelled: true }));

  it('loads the catalogue and renders all lead-time prices', fakeAsync(() => {
    const fixture = TestBed.createComponent(AppComponent);
    fixture.detectChanges();
    http.expectOne('/api/catalog').flush(catalog);
    tick(350);
    http.expectOne('/api/quotes').flush(quoteResponse);
    tick(0);
    expect(fixture.componentInstance.quoteState).toBe('ready');
    expect(fixture.componentInstance.quotes.length).toBe(3);
    fixture.detectChanges();

    const compiled = fixture.nativeElement as HTMLElement;
    expect(compiled.querySelector('h1')?.textContent).toContain('Configure your part');
    expect(compiled.querySelectorAll('.rate-option').length).toBe(3);
    expect(compiled.querySelector('.breakdown-heading h3')?.textContent).toContain('Standard');
    expect(compiled.textContent).toContain('$338.00');

    compiled.querySelector<HTMLButtonElement>('.rate-option')?.click();
    fixture.detectChanges();
    expect(compiled.querySelector('.breakdown-heading h3')?.textContent).toContain('Economy');
  }));

  it('debounces edits before requesting the updated configuration', fakeAsync(() => {
    const fixture = TestBed.createComponent(AppComponent);
    fixture.detectChanges();
    http.expectOne('/api/catalog').flush(catalog);
    tick(350);
    http.expectOne('/api/quotes').flush(quoteResponse);

    fixture.componentInstance.quoteForm.controls.quantity.setValue(30);
    tick(349);
    http.expectNone('/api/quotes');
    tick(1);
    const request = http.expectOne('/api/quotes');
    expect(request.request.body.quantity).toBe(30);
    request.flush({ ...quoteResponse, quantity: 30 });
  }));

  it('cancels an older quote when the configuration changes during a request', fakeAsync(() => {
    const fixture = TestBed.createComponent(AppComponent);
    fixture.detectChanges();
    http.expectOne('/api/catalog').flush(catalog);
    tick(350);
    const staleRequest = http.expectOne('/api/quotes');

    fixture.componentInstance.quoteForm.controls.quantity.setValue(26);
    tick(350);

    expect(staleRequest.cancelled).toBeTrue();
    const latestRequest = http.expectOne('/api/quotes');
    expect(latestRequest.request.body.quantity).toBe(26);
    latestRequest.flush({ ...quoteResponse, quantity: 26 });
  }));

  it('shows API validation messages on the matching field', fakeAsync(() => {
    const fixture = TestBed.createComponent(AppComponent);
    fixture.detectChanges();
    http.expectOne('/api/catalog').flush(catalog);
    tick(350);
    http.expectOne('/api/quotes').flush(quoteResponse);

    fixture.componentInstance.quoteForm.controls.length.setValue(390);
    tick(350);
    http.expectOne('/api/quotes').flush({
      errors: [{ field: 'dimensionsMm.length', message: 'Length must be 300 mm or less.' }],
    }, { status: 422, statusText: 'Unprocessable Entity' });
    tick(0);
    fixture.detectChanges();

    const compiled = fixture.nativeElement as HTMLElement;
    expect(compiled.querySelector('#length')?.getAttribute('aria-invalid')).toBe('true');
    expect(compiled.textContent).toContain('Length must be 300 mm or less.');
  }));
});

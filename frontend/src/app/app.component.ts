import { CommonModule } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { Component, DestroyRef, OnInit, inject } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { EMPTY, catchError, distinctUntilChanged, startWith, switchMap, tap, timer } from 'rxjs';
import { QuoteCatalog, QuoteOption, QuoteRequest, QuoteResponse } from './quote.models';
import { QuoteService } from './quote.service';

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule],
  templateUrl: './quote-form.component.html',
  styleUrl: './app.component.css'
})
export class AppComponent implements OnInit {
  private readonly formBuilder = inject(FormBuilder);
  private readonly quoteService = inject(QuoteService);
  private readonly destroyRef = inject(DestroyRef);

  readonly quoteForm = this.formBuilder.nonNullable.group({
    material: ['aluminium-6061', Validators.required],
    length: [50, [Validators.required, Validators.min(0.01)]],
    width: [40, [Validators.required, Validators.min(0.01)]],
    height: [20, [Validators.required, Validators.min(0.01)]],
    quantity: [25, [Validators.required, Validators.min(1), Validators.pattern(/^\d+$/)]],
  });

  catalog: QuoteCatalog | null = null;
  quotes: QuoteOption[] = [];
  selectedQuoteCode: string | null = null;
  quoteState: 'idle' | 'waiting' | 'loading' | 'ready' | 'error' = 'idle';
  catalogError: string | null = null;
  quoteError: string | null = null;
  serverFieldErrors: Record<string, string> = {};

  get selectedQuote(): QuoteOption | undefined {
    return this.quotes.find((quote) => quote.code === this.selectedQuoteCode);
  }

  ngOnInit(): void {
    this.quoteService.getCatalog()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (catalog) => {
          this.catalog = catalog;
          this.setDimensionLimits();
          this.watchConfiguration();
        },
        error: () => {
          this.catalogError = 'The material catalogue could not be loaded. Refresh to try again.';
        },
      });
  }

  fieldMessage(field: string): string | null {
    if (this.serverFieldErrors[field]) return this.serverFieldErrors[field];

    const control = this.quoteForm.controls[field as keyof typeof this.quoteForm.controls];
    if (!control || !(control.dirty || control.touched)) return null;
    if (control.hasError('required')) return 'This field is required.';
    if (control.hasError('min')) {
      return field === 'quantity' ? 'Quantity must be at least 1.' : 'Enter a dimension greater than 0 mm.';
    }
    if (control.hasError('max')) {
      const maximum = this.catalog?.maxDimensionsMm[field as 'length' | 'width' | 'height'];
      return `Maximum ${field} is ${maximum} mm.`;
    }
    if (control.hasError('pattern')) return 'Enter a whole number of parts.';
    return null;
  }

  deliveryDate(days: number): Date {
    const date = new Date();
    date.setDate(date.getDate() + days);
    return date;
  }

  selectQuote(quote: QuoteOption): void {
    this.selectedQuoteCode = quote.code;
  }

  private setDimensionLimits(): void {
    if (!this.catalog) return;
    for (const field of ['length', 'width', 'height'] as const) {
      this.quoteForm.controls[field].setValidators([
        Validators.required,
        Validators.min(0.01),
        Validators.max(this.catalog.maxDimensionsMm[field]),
      ]);
      this.quoteForm.controls[field].updateValueAndValidity({ emitEvent: false });
    }
  }

  private watchConfiguration(): void {
    this.quoteForm.valueChanges
      .pipe(
        startWith(this.quoteForm.getRawValue()),
        distinctUntilChanged((previous, current) =>
          previous.material === current.material
          && previous.length === current.length
          && previous.width === current.width
          && previous.height === current.height
          && previous.quantity === current.quantity,
        ),
        switchMap(() => {
          this.quotes = [];
          this.selectedQuoteCode = null;
          this.serverFieldErrors = {};
          this.quoteError = null;
          this.quoteState = this.quoteForm.valid ? 'waiting' : 'idle';

          return timer(350).pipe(
            switchMap(() => {
              if (!this.quoteForm.valid) {
                this.quoteState = 'idle';
                return EMPTY;
              }

              this.quoteState = 'loading';
              return this.quoteService.getQuotes(this.toRequest()).pipe(
                tap((response) => this.applyQuoteResponse(response)),
                catchError((error: HttpErrorResponse) => {
                  this.applyQuoteError(error);
                  return EMPTY;
                }),
              );
            }),
          );
        }),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe();
  }

  private toRequest(): QuoteRequest {
    const value = this.quoteForm.getRawValue();
    return {
      material: value.material,
      quantity: value.quantity,
      dimensionsMm: { length: value.length, width: value.width, height: value.height },
    };
  }

  private applyQuoteResponse(response: QuoteResponse): void {
    this.quotes = response.quotes;
    this.selectedQuoteCode = response.quotes.find((quote) => quote.code === 'standard')?.code
      ?? response.quotes[0]?.code
      ?? null;
    this.quoteState = 'ready';
  }

  private applyQuoteError(error: HttpErrorResponse): void {
    const errors = error.error?.errors as Array<{ field: string; message: string }> | undefined;
    const fieldMap: Record<string, string> = {
      'dimensionsMm.length': 'length',
      'dimensionsMm.width': 'width',
      'dimensionsMm.height': 'height',
      material: 'material',
      quantity: 'quantity',
    };

    for (const item of errors ?? []) {
      const field = fieldMap[item.field];
      if (field) this.serverFieldErrors[field] = item.message;
    }
    this.quoteError = errors?.length
      ? 'Please review the highlighted fields.'
      : 'We could not calculate this quote. Try again.';
    this.quoteState = 'error';
  }
}

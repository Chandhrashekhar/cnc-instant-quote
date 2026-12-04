import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { QuoteCatalog, QuoteRequest, QuoteResponse } from './quote.models';

@Injectable({ providedIn: 'root' })
export class QuoteService {
  private readonly http = inject(HttpClient);

  getCatalog(): Observable<QuoteCatalog> {
    return this.http.get<QuoteCatalog>('/api/catalog');
  }

  getQuotes(configuration: QuoteRequest): Observable<QuoteResponse> {
    return this.http.post<QuoteResponse>('/api/quotes', configuration);
  }
}
import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { firstValueFrom } from 'rxjs';
import {
  IFTA_PUBLIC_URL,
  IFTA_STATUS_URL,
  SUBMIT_IFTA_QUESTION_URL,
} from '../config/darul-ifta-api.config';
import type {
  IftaStatusResponse,
  IftaSubmitPayload,
  IftaSubmitResponse,
  PublicFatwa,
  PublicFatwaListResponse,
  PublicFatwaResponse,
} from '../models/darul-ifta';

/** Why a call failed: the page picks a translated message unless the server sent its own. */
export type IftaErrorKind = 'network' | 'rate' | 'notFound' | 'invalid' | 'server';

export class IftaApiError extends Error {
  constructor(
    readonly kind: IftaErrorKind,
    /** The server's own `{ error }` text, when it sent one. */
    readonly serverMessage: string | null,
  ) {
    super(serverMessage ?? kind);
    this.name = 'IftaApiError';
  }
}

@Injectable({ providedIn: 'root' })
export class DarulIftaService {
  private readonly http = inject(HttpClient);

  async submit(payload: IftaSubmitPayload): Promise<IftaSubmitResponse> {
    try {
      const res = await firstValueFrom(
        this.http.post<IftaSubmitResponse>(SUBMIT_IFTA_QUESTION_URL, payload),
      );
      if (!res?.ok || !res.reference) throw new IftaApiError('server', null);
      return res;
    } catch (err) {
      throw toIftaError(err);
    }
  }

  async status(reference: string, contact: string): Promise<IftaStatusResponse> {
    try {
      const res = await firstValueFrom(
        // POST so the email or phone number never sits in a URL or server log.
        this.http.post<IftaStatusResponse>(IFTA_STATUS_URL, {
          reference: reference.trim(),
          contact: contact.trim(),
        }),
      );
      if (!res?.ok || !res.question) throw new IftaApiError('server', null);
      return res;
    } catch (err) {
      throw toIftaError(err);
    }
  }

  /** Published fatwas, newest first. */
  async listPublic(): Promise<readonly PublicFatwa[]> {
    try {
      const res = await firstValueFrom(this.http.get<PublicFatwaListResponse>(IFTA_PUBLIC_URL));
      if (!res?.ok || !Array.isArray(res.fatwas)) throw new IftaApiError('server', null);
      return res.fatwas;
    } catch (err) {
      throw toIftaError(err);
    }
  }

  /** One published fatwa, or null when there is none with that reference. */
  async getPublic(reference: string): Promise<PublicFatwa | null> {
    try {
      const res = await firstValueFrom(
        this.http.get<PublicFatwaResponse>(IFTA_PUBLIC_URL, { params: { reference: reference.trim() } }),
      );
      return res?.ok && res.fatwa ? res.fatwa : null;
    } catch (err) {
      const error = toIftaError(err);
      if (error.kind === 'notFound') return null;
      throw error;
    }
  }
}

/** Translation key of the fallback message for a failed call. */
export function iftaErrorKey(kind: IftaErrorKind): string {
  switch (kind) {
    case 'network':
      return 'ifta.err.network';
    case 'rate':
      return 'ifta.err.rate';
    case 'notFound':
      return 'ifta.err.notFound';
    case 'invalid':
      return 'ifta.ask.err.form';
    default:
      return 'ifta.err.server';
  }
}

/** What to show the visitor: the server's own words when it sent some, else a translated fallback. */
export function iftaErrorMessage(err: unknown, translate: (key: string) => string): string {
  const error = toIftaError(err);
  return error.serverMessage ?? translate(iftaErrorKey(error.kind));
}

export function toIftaError(err: unknown): IftaApiError {
  if (err instanceof IftaApiError) return err;
  if (err instanceof HttpErrorResponse) {
    const message = errorText(err.error);
    if (err.status === 0) return new IftaApiError('network', null);
    if (err.status === 404) return new IftaApiError('notFound', message);
    if (err.status === 429) return new IftaApiError('rate', message);
    if (err.status === 400 || err.status === 409) return new IftaApiError('invalid', message);
    return new IftaApiError('server', message);
  }
  return new IftaApiError('server', null);
}

/** The `{ error: "..." }` text of a JSON error body; never an HTML error page. */
function errorText(body: unknown): string | null {
  if (typeof body === 'string') {
    const trimmed = body.trim();
    if (!trimmed) return null;
    try {
      return errorText(JSON.parse(trimmed));
    } catch {
      return trimmed.length < 280 && !trimmed.startsWith('<') ? trimmed : null;
    }
  }
  if (!body || typeof body !== 'object') return null;
  const value = (body as Record<string, unknown>)['error'];
  return typeof value === 'string' && value.trim() ? value.trim() : null;
}

import { Request } from 'express';
import { AppError } from '../middleware/errorHandler';

/**
 * Cursor pagination (P0-10). Default limit 25, max 100.
 * The cursor is an opaque base64url token encoding the last item's
 * (createdAt, id); lists are ordered by createdAt desc, id desc, so the
 * cursor condition is: createdAt < cursor.createdAt OR
 * (createdAt = cursor.createdAt AND id < cursor.id).
 */

export interface PageCursor {
  createdAt: string;
  id: string;
}

export interface ParsedPagination {
  limit: number;
  cursor: PageCursor | null;
}

export const DEFAULT_PAGE_LIMIT = 25;
export const MAX_PAGE_LIMIT = 100;

export function parsePagination(req: Request): ParsedPagination {
  const rawLimit = req.query.limit;
  let limit = DEFAULT_PAGE_LIMIT;
  if (rawLimit !== undefined) {
    const parsed = Number(rawLimit);
    if (!Number.isInteger(parsed) || parsed < 1) {
      throw new AppError('limit must be a positive integer', 400);
    }
    limit = Math.min(parsed, MAX_PAGE_LIMIT);
  }

  let cursor: PageCursor | null = null;
  const rawCursor = req.query.cursor;
  if (typeof rawCursor === 'string' && rawCursor.length > 0) {
    try {
      const decoded = JSON.parse(Buffer.from(rawCursor, 'base64url').toString('utf-8')) as unknown;
      if (
        typeof decoded !== 'object' ||
        decoded === null ||
        typeof (decoded as PageCursor).createdAt !== 'string' ||
        typeof (decoded as PageCursor).id !== 'string' ||
        Number.isNaN(Date.parse((decoded as PageCursor).createdAt))
      ) {
        throw new Error('invalid cursor shape');
      }
      cursor = decoded as PageCursor;
    } catch {
      throw new AppError('Invalid pagination cursor', 400);
    }
  }

  return { limit, cursor };
}

/** Where fragment selecting rows strictly after the cursor in list order. */
export function cursorWhere(cursor: PageCursor | null): object | undefined {
  if (!cursor) return undefined;
  const at = new Date(cursor.createdAt);
  return {
    OR: [{ createdAt: { lt: at } }, { createdAt: { equals: at }, id: { lt: cursor.id } }],
  };
}

export interface PageMeta {
  limit: number;
  nextCursor: string | null;
  hasMore: boolean;
}

/**
 * Given rows fetched with take = limit + 1, return the page slice and
 * metadata. The caller passes the fetched rows (already ordered) and the
 * requested limit.
 */
export function toPage<T extends { createdAt: Date; id: string }>(
  rows: T[],
  limit: number,
): { items: T[]; page: PageMeta } {
  const hasMore = rows.length > limit;
  const items = hasMore ? rows.slice(0, limit) : rows;
  const last = items[items.length - 1];
  return {
    items,
    page: {
      limit,
      hasMore,
      nextCursor: hasMore && last
        ? Buffer.from(JSON.stringify({ createdAt: last.createdAt.toISOString(), id: last.id })).toString('base64url')
        : null,
    },
  };
}

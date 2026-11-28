export interface CalendarEvent {
  uid: string;
  /** All-day event start (a Date at 12:00 UTC). */
  date: Date;
  /** Length in days (default 1). */
  days?: number;
  summary: string;
  description?: string;
  /** Add a reminder at 09:00 the day before. */
  alarm?: boolean;
}
/** An iCalendar (.ics) file with all-day events, CRLF line endings and 75-octet folding. */
export function buildICS(options: { name: string; events: CalendarEvent[]; now?: Date }): string;
export function fold(line: string): string;
/** Browser only: offer a Blob or text as a download. */
export function downloadFile(filename: string, data: Blob | string, type?: string): void;

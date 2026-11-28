/** A date in the Hijri (Umm al-Qura) calendar. */
export interface HijriDate { y: number; m: number; d: number }
/** A Gregorian date as numbers (month 1–12). */
export interface GregorianParts { y: number; m: number; d: number }
/** Years, months and days between two dates. */
export interface Span { years: number; months: number; days: number }

export const MIN_HIJRI: HijriDate;
export const MAX_HIJRI: HijriDate;
/** 12 Nov 1882 (1 Muharram 1300), at 12:00 UTC. */
export const MIN_DATE: Date;
/** 16 Nov 2077 (30 Dhu al-Hijjah 1500), at 12:00 UTC. */
export const MAX_DATE: Date;

/** True when the runtime's Intl data includes the Umm al-Qura calendar. */
export function isSupported(): boolean;
export function inRange(date: Date): boolean;

/** Gregorian → Hijri. Null for an invalid or out-of-range date. */
export function toHijri(y: number, m: number, d: number): HijriDate | null;
/** Hijri → Gregorian (a Date at 12:00 UTC). Null when that Hijri day doesn't exist (e.g. the 30th of a 29-day month). */
export function toGregorian(hy: number, hm: number, hd: number): Date | null;
/** The Hijri date of a Date (read in UTC). */
export function hijriOf(date: Date): HijriDate;
/** 29 or 30. */
export function hijriMonthLength(hy: number, hm: number): 29 | 30;
export function gregorianMonthLength(y: number, m: number): number;

export type ValidationError = 'empty' | 'month' | 'day' | 'monthLength' | 'range';
/** Check typed input in either calendar ('h' Hijri, 'g' Gregorian). */
export function validateDate(
  mode: 'h' | 'g',
  input: { y: number; m: number; d: number },
): { g: Date; h: HijriDate; error?: undefined } | { error: ValidationError; field?: 'd' | 'm' | 'y'; len?: number };

/** Today's local date as a Date at 12:00 UTC. */
export function todayUTC(): Date;
export function gParts(date: Date): GregorianParts;
/** A Gregorian date at 12:00 UTC. */
export function gDate(y: number, m: number, d: number): Date;
/** Whole days from a to b. */
export function daysBetween(a: Date, b: Date): number;
export function diffParts(a: Date, b: Date): Span & { sign: -1 | 0 | 1 };
export function hijriDiff(a: HijriDate, b: HijriDate): Span;

export function addDays(date: Date, n: number): Date;
/** Same day n Gregorian months later, day clamped (31 Jan + 1 → 28/29 Feb). */
export function addGregorianMonths(date: Date, n: number): Date | null;
/** Same day n Hijri months later, 30th clamped to 29th when needed. */
export function addHijriMonths(h: HijriDate, n: number): HijriDate;
export function addHijriMonthsToDate(date: Date, n: number): Date | null;
/** Days in [from, to) that are not weekend days (default Friday and Saturday). */
export function countWorkingDays(from: Date, to: Date, weekend?: number[]): number;
export function monthGrid(cal: 'h' | 'g', y: number, m: number): { first: Date; len: number; offset: number } | null;

/** Moon age in days, illuminated fraction (0–1), and position in the cycle (0 new, 0.5 full). */
export function moonPhase(date: Date): { age: number; illum: number; waxing: boolean; fraction: number };

export interface Occasion { key: string; cal: 'h' | 'g'; m: number | null; d: number; span?: number | ((hijriYear: number) => number) }
export interface Occurrence { key: string; date: Date; hijri: HijriDate; days: number }
/** Ramadan, the two Eids, Arafah, Ashura, the white days, Saudi Founding, Flag and National Days, and more. */
export const OCCASIONS: Occasion[];
export function occurrences(o: Occasion, from: Date, count?: number): Occurrence[];
export function upcomingOccasions(from: Date): Occurrence[];

export function ageReport(birth: Date, today: Date): {
  gregorian: Span & { sign: number };
  hijri: Span;
  daysLived: number;
  weekday: number;
  birthHijri: HijriDate;
  nextGregorian: { date: Date; turns: number };
  nextHijri: { date: Date; hijri: HijriDate; turns: number } | null;
};

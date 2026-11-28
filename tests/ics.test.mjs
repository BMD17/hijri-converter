import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildICS, fold } from '../ics.js';
import { gDate } from '../calendar.js';

const ics = buildICS({
  name: 'ميقات',
  now: new Date(Date.UTC(2026, 10, 28, 7, 30, 0)),
  events: [
    { uid: 'ramadan-1448@miqat', date: gDate(2027, 2, 8), summary: 'بداية رمضان ١٤٤٨ هـ', description: 'حسب تقويم أم القرى; قد يختلف يوماً, حسب الرؤية' },
    { uid: 'white-1448-7@miqat', date: gDate(2026, 12, 22), days: 3, summary: 'الأيام البيض', alarm: true },
  ],
});

test('ics structure', () => {
  assert.ok(ics.startsWith('BEGIN:VCALENDAR\r\nVERSION:2.0\r\n'));
  assert.ok(ics.endsWith('END:VCALENDAR\r\n'));
  assert.ok(!/[^\r]\n/.test(ics), 'every line ends with CRLF');
  assert.equal((ics.match(/BEGIN:VEVENT/g) || []).length, 2);
  assert.match(ics, /DTSTAMP:20261128T073000Z/);
});

test('all-day dates with exclusive end', () => {
  assert.match(ics, /DTSTART;VALUE=DATE:20270208\r\nDTEND;VALUE=DATE:20270209/);
  assert.match(ics, /DTSTART;VALUE=DATE:20261222\r\nDTEND;VALUE=DATE:20261225/);
});

test('text is escaped and the alarm is the day before', () => {
  const unfolded = ics.replace(/\r\n /g, '');
  assert.ok(unfolded.includes('DESCRIPTION:حسب تقويم أم القرى\\; قد يختلف يوماً\\, حسب الرؤية'));
  assert.match(ics, /BEGIN:VALARM\r\nACTION:DISPLAY\r\nDESCRIPTION:الأيام البيض\r\nTRIGGER:-PT15H\r\nEND:VALARM/);
});

test('lines fold at 75 octets without breaking UTF-8', () => {
  const enc = new TextEncoder();
  for (const line of ics.split('\r\n')) assert.ok(enc.encode(line).length <= 75, line);
  const long = 'SUMMARY:' + 'ميقات '.repeat(40);
  const folded = fold(long);
  assert.equal(folded.replace(/\r\n /g, ''), long);
  for (const l of folded.split('\r\n')) assert.ok(enc.encode(l).length <= 75);
});

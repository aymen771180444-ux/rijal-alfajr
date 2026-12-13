// Core domain types, exactly as in docs/CONTRACTS.md.
// This file has NO imports so it can be loaded directly by Deno (Supabase Edge Functions).

export type CountryCode = string; // ISO 3166-1 alpha-2
export type LocalDate = string; // 'YYYY-MM-DD' in the MOSQUE time zone

export interface Child {
  id: string; // uuid, created on device, also the pocket-card id
  firstName: string;
  fatherName: string;
  age: number;
  country: CountryCode;
  primaryMosqueId: string | null;
  guardianId: string; // auth user id (anonymous allowed)
}

export interface Mosque {
  id: string;
  name: string;
  city: string;
  country: CountryCode;
  region: string; // province/state
  type: 'jami' | 'masjid' | 'musalla';
  lat: number;
  lng: number;
  timeZone: string; // IANA, e.g. 'Africa/Algiers'
  fajrTime: string; // 'HH:mm' local, set/confirmed by imam ('fixed' mode; polar fallback in 'auto')
  // Daily Fajr (D35, C-08). Optional so cached rows from before C-08 stay valid: absent = 'fixed'.
  fajrMode?: 'auto' | 'fixed';
  fajrMethod?: string; // a FajrMethod from fajr.ts, e.g. 'MWL', 'UmmAlQura'
  fajrOffsetMin?: number; // imam correction in minutes, −30…+60 ('auto' only)
  status: 'pending' | 'approved' | 'rejected' | 'suspended';
}

export type AttendanceSource = 'child_scan' | 'card_scan' | 'manual';
export type AttendanceStatus = 'pending' | 'confirmed' | 'rejected';

export interface Attendance {
  id: string;
  childId: string;
  mosqueId: string;
  date: LocalDate;
  source: AttendanceSource;
  scannedAt: string; // ISO UTC
  totpStep?: number; // child_scan only
  totpCode?: string; // child_scan only
  recordedBy?: string; // card_scan/manual: staff user id
  status: AttendanceStatus;
}

// Edge Function `notify-owner` (C-16, D40). Admin alerts to the project owner by e-mail (Resend free tier).
// Never called by the apps. Two callers:
//  1. The database (pg_net) "pokes" it with POST { "kind": "mosque" | "daily" }:
//       mosque -> claims every mosque not yet alerted and e-mails the list, each with a suspend link;
//       daily  -> once per UTC day, e-mails counts (new children, mosques, attendance). Children: counts only.
//     A poke carries no data: the function reads and claims the rows itself, so calling it twice is harmless
//     (verify_jwt = false). On a send failure the claim is released; the hourly retry job sends it later.
//  2. The owner, from the e-mail link: GET ?m=<mosque id>&t=<admin token>[&do=suspend|approve].
//     Without `do` it only shows the mosque's status and the action link (mail scanners that pre-open links
//     change nothing). Plain-text pages: Supabase serves function HTML as text anyway.
// Secrets (Edge Function secrets, set by the owner in the dashboard): RESEND_API_KEY, OWNER_EMAIL,
// optional MAIL_FROM (default "Rijal Al-Fajr <onboarding@resend.dev>", which may only send to the Resend
// account's own address — that is the owner, which is all we need).
import { isUuid, json, serviceClient } from '../_shared/http.ts';

type Kind = 'mosque' | 'daily';

interface NewMosque {
  id: string;
  name: string;
  city: string;
  region: string;
  country: string;
  type: string;
  created_at: string;
  admin_token: string;
}

const TYPE_AR: Record<string, string> = { jami: 'جامع', masjid: 'مسجد', musalla: 'مصلى' };

export function escapeHtml(s: string): string {
  return s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
}

function adminLink(base: string, m: NewMosque, action?: 'suspend' | 'approve'): string {
  const u = new URL(`${base}/functions/v1/notify-owner`);
  u.searchParams.set('m', m.id);
  u.searchParams.set('t', m.admin_token);
  if (action) u.searchParams.set('do', action);
  return u.toString();
}

export function mosqueEmail(base: string, mosques: NewMosque[]): { subject: string; html: string; text: string } {
  const subject =
    mosques.length === 1
      ? `رجال الفجر: مسجد جديد — ${mosques[0].name}`
      : `رجال الفجر: ${mosques.length} مساجد جديدة`;
  const rows = mosques.map((m) => {
    const where = [m.city, m.region, m.country].filter(Boolean).join('، ');
    return {
      html:
        `<li style="margin-bottom:12px"><b>${escapeHtml(m.name)}</b> (${escapeHtml(TYPE_AR[m.type] ?? m.type)})<br>` +
        `${escapeHtml(where)}<br>` +
        `<a href="${escapeHtml(adminLink(base, m))}">إدارة هذا المسجد (إيقاف إن كان وهمياً)</a></li>`,
      text: `- ${m.name} (${TYPE_AR[m.type] ?? m.type}) — ${where}\n  إدارة: ${adminLink(base, m)}`,
    };
  });
  const intro = 'سُجّل في التطبيق وفُعّل تلقائياً:';
  const outro = 'إن رأيت مسجداً وهمياً فافتح رابطه واضغط «إيقاف». يمكنك إعادة تفعيله من الرابط نفسه.';
  return {
    subject,
    html:
      `<div dir="rtl" style="font-family:Tahoma,Arial,sans-serif;font-size:15px">` +
      `<p>${intro}</p><ul>${rows.map((r) => r.html).join('')}</ul><p style="color:#666">${outro}</p></div>`,
    text: `${intro}\n${rows.map((r) => r.text).join('\n')}\n\n${outro}`,
  };
}

export interface DailyStats {
  new_children: number;
  total_children: number;
  new_mosques: number;
  active_mosques: number;
  suspended_mosques: number;
  attendance_24h: number;
}

export function dailyEmail(day: string, s: DailyStats): { subject: string; html: string; text: string } {
  const lines = [
    `أطفال جدد خلال 24 ساعة: ${s.new_children}`,
    `مجموع الأطفال: ${s.total_children}`,
    `مساجد جديدة خلال 24 ساعة: ${s.new_mosques}`,
    `مساجد نشطة: ${s.active_mosques}`,
    `مساجد موقوفة: ${s.suspended_mosques}`,
    `حضور مؤكَّد للفجر خلال 24 ساعة: ${s.attendance_24h}`,
  ];
  return {
    subject: `رجال الفجر: ملخص يوم ${day} — ${s.new_children} طفل جديد`,
    html:
      `<div dir="rtl" style="font-family:Tahoma,Arial,sans-serif;font-size:15px"><p>الملخص اليومي:</p><ul>` +
      lines.map((l) => `<li>${escapeHtml(l)}</li>`).join('') +
      `</ul></div>`,
    text: `الملخص اليومي:\n${lines.map((l) => `- ${l}`).join('\n')}`,
  };
}

async function sendEmail(mail: { subject: string; html: string; text: string }): Promise<void> {
  const key = Deno.env.get('RESEND_API_KEY')!;
  const to = Deno.env.get('OWNER_EMAIL')!;
  const from = Deno.env.get('MAIL_FROM') ?? 'Rijal Al-Fajr <onboarding@resend.dev>';
  const res = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ from, to: [to], ...mail }),
  });
  if (!res.ok) throw new Error(`resend ${res.status}: ${(await res.text()).slice(0, 300)}`);
}

function text(body: string, status = 200): Response {
  return new Response(body, {
    status,
    headers: { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store' },
  });
}

const STATUS_AR: Record<string, string> = {
  approved: 'نشط',
  suspended: 'موقوف',
  pending: 'بانتظار الموافقة',
  rejected: 'مرفوض',
};

async function handleAdminLink(url: URL): Promise<Response> {
  const m = url.searchParams.get('m');
  const t = url.searchParams.get('t') ?? '';
  const action = url.searchParams.get('do');
  if (!isUuid(m) || !/^[0-9a-f]{48}$/.test(t)) return text('رابط غير صالح.', 400);
  const admin = serviceClient();

  if (action === 'suspend' || action === 'approve') {
    const status = action === 'suspend' ? 'suspended' : 'approved';
    const { data, error } = await admin.rpc('owner_set_mosque_status', { p_mosque: m, p_token: t, p_status: status });
    if (error) return text('حدث خطأ، حاول مرة أخرى.', 500);
    if (!data) return text('رابط غير صالح.', 404);
    return text(
      action === 'suspend'
        ? `تم إيقاف «${data}». لن يظهر رمز الحضور فيه بعد الآن.\nلإعادة تفعيله: ${linkFor(url, 'approve')}`
        : `تمت إعادة تفعيل «${data}».\nلإيقافه: ${linkFor(url, 'suspend')}`,
    );
  }

  const { data, error } = await admin.rpc('owner_mosque_by_token', { p_mosque: m, p_token: t });
  if (error) return text('حدث خطأ، حاول مرة أخرى.', 500);
  const row = (data as { name: string; city: string; status: string }[] | null)?.[0];
  if (!row) return text('رابط غير صالح.', 404);
  const next = row.status === 'suspended' ? 'approve' : 'suspend';
  return text(
    `المسجد: ${row.name} – ${row.city}\nالحالة: ${STATUS_AR[row.status] ?? row.status}\n\n` +
      (next === 'suspend' ? 'لإيقاف هذا المسجد افتح: ' : 'لإعادة تفعيله افتح: ') +
      linkFor(url, next),
  );
}

function linkFor(url: URL, action: 'suspend' | 'approve'): string {
  const base = Deno.env.get('SUPABASE_URL') ?? url.origin;
  const u = new URL(`${base}/functions/v1/notify-owner`);
  u.searchParams.set('m', url.searchParams.get('m')!);
  u.searchParams.set('t', url.searchParams.get('t')!);
  u.searchParams.set('do', action);
  return u.toString();
}

async function handlePoke(kind: Kind): Promise<Response> {
  // Not configured yet: claim nothing, so nothing is lost before the owner adds the secrets.
  if (!Deno.env.get('RESEND_API_KEY') || !Deno.env.get('OWNER_EMAIL')) {
    return json({ ok: false, reason: 'not_configured' }, 503);
  }
  const admin = serviceClient();
  const base = Deno.env.get('SUPABASE_URL')!;

  if (kind === 'mosque') {
    const { data, error } = await admin.rpc('owner_claim_new_mosques');
    if (error) return json({ ok: false, reason: 'server_error' }, 500);
    const mosques = (data ?? []) as NewMosque[];
    if (mosques.length === 0) return json({ ok: true, sent: 0 });
    try {
      await sendEmail(mosqueEmail(base, mosques));
    } catch (e) {
      await admin.rpc('owner_unclaim_mosques', { p_ids: mosques.map((m) => m.id) });
      console.error('notify-owner mosque mail failed', String(e));
      return json({ ok: false, reason: 'send_failed' }, 502);
    }
    return json({ ok: true, sent: mosques.length });
  }

  const day = new Date().toISOString().slice(0, 10);
  const { data: claimed, error } = await admin.rpc('owner_claim_daily_digest', { p_day: day });
  if (error) return json({ ok: false, reason: 'server_error' }, 500);
  if (!claimed) return json({ ok: true, sent: 0, reason: 'already_sent' });
  try {
    const { data: stats, error: statsError } = await admin.rpc('owner_daily_stats');
    if (statsError) throw new Error(statsError.message);
    await sendEmail(dailyEmail(day, stats as DailyStats));
  } catch (e) {
    await admin.rpc('owner_unclaim_daily_digest', { p_day: day });
    console.error('notify-owner daily mail failed', String(e));
    return json({ ok: false, reason: 'send_failed' }, 502);
  }
  return json({ ok: true, sent: 1 });
}

Deno.serve(async (req: Request): Promise<Response> => {
  try {
    const url = new URL(req.url);
    if (req.method === 'GET') return await handleAdminLink(url);
    if (req.method !== 'POST') return json({ error: 'method_not_allowed' }, 405);
    let body: { kind?: unknown } = {};
    try {
      body = (await req.json()) as { kind?: unknown };
    } catch {
      return json({ error: 'bad_request' }, 400);
    }
    if (body.kind !== 'mosque' && body.kind !== 'daily') return json({ error: 'bad_kind' }, 400);
    return await handlePoke(body.kind);
  } catch (e) {
    console.error('notify-owner error', String(e));
    return json({ ok: false, reason: 'server_error' }, 500);
  }
});

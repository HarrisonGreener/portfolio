// Emails messages from the contact forms on harrisongreener.co.uk to Harry, through Resend.
// Any answer other than 200 makes the site fall back to the visitor's own email app, Gmail or Outlook.
import { DurableObject } from 'cloudflare:workers';

const PER_PERSON = 5, PER_DAY = 30, HOUR = 3600e3;   // 5 an hour each, 30 a day in total

const line = (v, max) => String(v ?? '').replace(/[\u0000-\u001f\u007f\u2028\u2029]+/g, ' ').trim().slice(0, max);

const esc = (t) => t.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

// A plain and a formatted version. Mail filters trust emails that have both.
function compose(name, email, message, page) {
  const from = 'Sent by ' + name + ' (' + email + ') from the contact form on harrisongreener.co.uk' + page + '. Reply to this email to answer them.';
  return {
    text: message + '\n\n' + from,
    html: '<!DOCTYPE html><html lang="en-GB"><head><meta charset="utf-8"><title>New enquiry</title></head><body style="margin:0;padding:24px;background:#ffffff;font:16px/1.5 Arial,sans-serif;color:#141414">'
      + '<div style="max-width:560px"><p style="margin:0 0 24px">' + esc(message).replace(/\r?\n/g, '<br>') + '</p>'
      + '<p style="margin:0;padding-top:16px;border-top:1px solid #dddddd;font-size:14px;color:#5c5c59">' + esc(from) + '</p></div></body></html>',
  };
}

// Counts messages. Kept in storage, so the daily limit survives restarts. Holds no names, emails or messages.
export class Limits extends DurableObject {
  async allow(who) {
    const now = Date.now();
    const sent = ((await this.ctx.storage.get('sent')) || []).filter((s) => now - s.at < 24 * HOUR);
    if (sent.length >= PER_DAY || sent.filter((s) => s.who === who && now - s.at < HOUR).length >= PER_PERSON) return false;
    sent.push({ who, at: now });
    await this.ctx.storage.put('sent', sent);
    await this.ctx.storage.setAlarm(now + 24 * HOUR);
    return true;
  }
  async alarm() { await this.ctx.storage.deleteAll(); }   // nothing sent for a day: forget everything
}

// A scrambled form of the visitor's IP address. IPv6 is cut to its network, as one person has many addresses.
async function visitor(req, secret) {
  let ip = req.headers.get('cf-connecting-ip') || '?';
  if (ip.includes(':')) {
    const [a, b = ''] = ip.split('::'), left = a.split(':').filter(Boolean), right = b.split(':').filter(Boolean);
    while (ip.includes('::') && left.length + right.length < 8) left.push('0');
    ip = left.concat(right).slice(0, 4).join(':');
  }
  const hash = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(secret + ip));
  return btoa(String.fromCharCode(...new Uint8Array(hash).slice(0, 12)));
}

export default {
  async fetch(req, env) {
    const sites = env.SITES.split(','), origin = req.headers.get('origin') || '';
    const headers = {
      'Access-Control-Allow-Origin': sites.includes(origin) ? origin : sites[0],
      'Access-Control-Allow-Headers': 'content-type',
      'Access-Control-Allow-Methods': 'POST, OPTIONS',
      'Access-Control-Max-Age': '86400',
      Vary: 'Origin',
    };
    const reply = (status, message) => Response.json({ sent: status === 200, message }, { status, headers });

    if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers });
    if (req.method !== 'POST' || !sites.includes(origin)) return reply(403, 'Not allowed');
    if (Number(req.headers.get('content-length')) > 40000) return reply(413, 'Too long');

    let d;
    try {
      const raw = await req.text();
      if (raw.length > 20000) return reply(413, 'Too long');
      d = JSON.parse(raw);
    } catch { return reply(400, 'Not readable'); }
    if (!d || typeof d !== 'object') return reply(400, 'Not readable');
    if (d.honey) return reply(400, 'Not sent');   // a hidden box only bots fill in

    const name = line(d.name, 100), email = line(d.email, 200), message = String(d.message ?? '').trim();
    if (!name || !message || !/^[^\s@<>,;:"()[\]\\]+@[^\s@<>,;:"()[\]\\]+\.[^\s@<>,;:"()[\]\\]+$/.test(email)) return reply(400, 'Name, email and message needed');
    if (!env.RESEND_API_KEY) { console.error('RESEND_API_KEY is missing'); return reply(500, 'Not set up'); }

    try {
      const limits = env.LIMITS.get(env.LIMITS.idFromName('all'));
      if (!(await limits.allow(await visitor(req, env.RESEND_API_KEY)))) return reply(429, 'Too many messages');

      const r = await fetch(env.RESEND_URL || 'https://api.resend.com/emails', {
        method: 'POST',
        headers: { Authorization: 'Bearer ' + env.RESEND_API_KEY, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          from: env.FROM, to: [env.TO], reply_to: email,
          subject: line(d.subject, 200) || 'New enquiry from ' + name,
          ...compose(name, email, message, /^\/[\w\/-]*$/.test(d.page) ? d.page.slice(0, 100) : ''),
        }),
        signal: AbortSignal.timeout(9000),
      });
      if (!r.ok) { console.error('Resend said', r.status, await r.text()); return reply(502, 'Not sent'); }
    } catch (e) { console.error('Could not send', String(e)); return reply(502, 'Not sent'); }
    return reply(200, 'Sent');
  },
};

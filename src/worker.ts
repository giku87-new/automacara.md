// Hardened Cloudflare Worker entrypoint for automacara.md
// Serves static pre-rendered assets, enforces security headers, blocks scanner probes,
// redirects duplicate hostnames (www / *.workers.dev) to https://automacara.md,
// and handles POST /api/lead inquiries with strict CORS, payload cap, and honeypot filtering.

export interface WorkerEnv {
  ASSETS: {
    fetch(request: Request): Promise<Response>;
  };
  TELEGRAM_BOT_TOKEN?: string;
  TELEGRAM_CHAT_ID?: string;
  WEB3FORMS_ACCESS_KEY?: string;
}

interface LeadAttribution {
  utm_source?: string;
  utm_medium?: string;
  utm_campaign?: string;
  utm_term?: string;
  utm_content?: string;
  gclid?: string;
  fbclid?: string;
  referrer?: string;
  landing_page?: string;
}

interface LeadPayload {
  name?: string;
  phone?: string;
  format?: string;
  location?: string;
  details?: string;
  website?: string;
  lang?: string;
  pageUrl?: string;
  attribution?: LeadAttribution;
  submittedAt?: string;
}

function escapeHtml(value: string): string {
  return value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

function formatSourceSummary(attr?: LeadAttribution): string {
  if (!attr || typeof attr !== 'object') return 'Direct';
  const utmParts = [attr.utm_source, attr.utm_medium, attr.utm_campaign]
    .map((v) => (v || '').trim().slice(0, 80))
    .filter(Boolean);
  const tags: string[] = [];
  if (attr.gclid) tags.push('[Google Ads gclid]');
  if (attr.fbclid) tags.push('[Meta fbclid]');

  if (utmParts.length > 0) {
    return [utmParts.join(' / '), ...tags].join(' ');
  }
  if (tags.length > 0) {
    return tags.join(' ');
  }
  if (attr.referrer && attr.referrer.trim()) {
    return attr.referrer.trim().slice(0, 150);
  }
  return 'Direct';
}

const SECURITY_HEADERS: Record<string, string> = {
  'X-Content-Type-Options': 'nosniff',
  'X-Frame-Options': 'DENY',
  'Referrer-Policy': 'strict-origin-when-cross-origin',
  'Strict-Transport-Security': 'max-age=31536000; includeSubDomains',
  'Permissions-Policy': 'camera=(), microphone=(), geolocation=(), payment=()'
};

const ALLOWED_ORIGINS = new Set([
  'https://automacara.md',
  'https://www.automacara.md',
  'https://automacara-md.clubturistic.workers.dev',
  'http://localhost:3000'
]);

const MAX_LEAD_BYTES = 8192;

function getCorsHeaders(origin: string | null): Record<string, string> {
  if (origin && ALLOWED_ORIGINS.has(origin)) {
    return {
      'Access-Control-Allow-Origin': origin,
      'Access-Control-Allow-Methods': 'POST, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type',
      Vary: 'Origin'
    };
  }
  return { Vary: 'Origin' };
}

function isScannerProbe(pathname: string): boolean {
  const low = pathname.toLowerCase();
  return (
    low.startsWith('/.env') ||
    low.startsWith('/.git') ||
    low.startsWith('/wp-admin') ||
    low.startsWith('/wp-login') ||
    low.startsWith('/phpmyadmin') ||
    low === '/admin' ||
    low.startsWith('/admin/') ||
    low.endsWith('.sql') ||
    low.endsWith('.db') ||
    low.endsWith('.sqlite') ||
    low.endsWith('.bak') ||
    low.endsWith('.php')
  );
}

export default {
  async fetch(request: Request, env: WorkerEnv): Promise<Response> {
    const url = new URL(request.url);
    const { pathname } = url;
    const method = request.method.toUpperCase();
    const origin = request.headers.get('Origin');

    // 1. Block scanner & exploit probes immediately
    if (isScannerProbe(pathname)) {
      return new Response('Not Found', {
        status: 404,
        headers: { 'Cache-Control': 'no-store', ...SECURITY_HEADERS }
      });
    }

    // 2. Method allowlist
    if (
      !(
        method === 'GET' ||
        method === 'HEAD' ||
        ((method === 'POST' || method === 'OPTIONS') && pathname === '/api/lead')
      )
    ) {
      return new Response('Method Not Allowed', {
        status: 405,
        headers: { Allow: 'GET, HEAD', 'Cache-Control': 'no-store', ...SECURITY_HEADERS }
      });
    }

    // 3. Anti-duplicate 301 canonical redirect for www and *.workers.dev (except /api/lead)
    if (
      pathname !== '/api/lead' &&
      (url.hostname === 'www.automacara.md' || url.hostname.endsWith('.workers.dev'))
    ) {
      return new Response(null, {
        status: 301,
        headers: {
          Location: `https://automacara.md${pathname}${url.search}`,
          'Cache-Control': 'public, max-age=3600',
          ...SECURITY_HEADERS
        }
      });
    }

    // 4. Lead Capture API (/api/lead)
    if (pathname === '/api/lead') {
      const corsHeaders = getCorsHeaders(origin);

      if (method === 'OPTIONS') {
        if (origin && !ALLOWED_ORIGINS.has(origin)) {
          return new Response('Forbidden', { status: 403, headers: SECURITY_HEADERS });
        }
        return new Response(null, {
          status: 204,
          headers: { ...SECURITY_HEADERS, ...corsHeaders }
        });
      }

      if (origin && !ALLOWED_ORIGINS.has(origin)) {
        return Response.json(
          { ok: false, error: 'Origin not allowed' },
          { status: 403, headers: { ...SECURITY_HEADERS, ...corsHeaders } }
        );
      }

      const contentLen = parseInt(request.headers.get('Content-Length') || '0', 10);
      if (contentLen > MAX_LEAD_BYTES) {
        return Response.json(
          { ok: false, error: 'Payload too large (max 8 KB)' },
          { status: 413, headers: { ...SECURITY_HEADERS, ...corsHeaders } }
        );
      }

      const rawText = await request.text();
      if (rawText.length > MAX_LEAD_BYTES) {
        return Response.json(
          { ok: false, error: 'Payload too large (max 8 KB)' },
          { status: 413, headers: { ...SECURITY_HEADERS, ...corsHeaders } }
        );
      }

      let body: LeadPayload;
      try {
        body = JSON.parse(rawText) as LeadPayload;
      } catch {
        return Response.json(
          { ok: false, error: 'Invalid JSON payload' },
          { status: 400, headers: { ...SECURITY_HEADERS, ...corsHeaders } }
        );
      }

      // Honeypot check: silently drop automated spam bots
      if (body.website && String(body.website).trim().length > 0) {
        return Response.json(
          { ok: true, deliveredVia: 'filtered' },
          { status: 200, headers: { ...SECURITY_HEADERS, ...corsHeaders } }
        );
      }

      const name = (body.name || '').trim().slice(0, 120);
      const phone = (body.phone || '').trim().slice(0, 50);
      const format = (body.format || 'Standard').trim().slice(0, 80);
      const location = (body.location || 'mun. Chișinău').trim().slice(0, 120);
      const details = (body.details || '-').trim().slice(0, 500);
      const lang = (body.lang || 'ro').trim().slice(0, 5);
      const pageUrl = (body.pageUrl || 'https://automacara.md/').trim().slice(0, 250);
      const sourceSummary = formatSourceSummary(body.attribution);

      if (!name || !phone) {
        return Response.json(
          { ok: false, error: 'Missing required fields' },
          { status: 400, headers: { ...SECURITY_HEADERS, ...corsHeaders } }
        );
      }

      console.log(
        JSON.stringify({
          message: 'lead_submission_received',
          name,
          phone,
          format,
          location,
          lang,
          source: sourceSummary,
          pageUrl,
          timestamp: new Date().toISOString()
        })
      );

      let deliveredVia = 'workers_log';

      if (env.TELEGRAM_BOT_TOKEN && env.TELEGRAM_CHAT_ID) {
        const cleanPhoneLink = phone.replace(/[^\d+]/g, '');
        const text = [
          '🏗 <b>SOLICITARE NOUĂ — AUTOMACARA.MD</b>',
          `• <b>Nume / Companie:</b> ${escapeHtml(name)}`,
          `• <b>Telefon:</b> <a href="tel:${escapeHtml(cleanPhoneLink)}">${escapeHtml(phone)}</a>`,
          `• <b>Format:</b> ${escapeHtml(format)}`,
          `• <b>Locație:</b> ${escapeHtml(location)}`,
          `• <b>Detalii:</b> ${escapeHtml(details)}`,
          `• <b>Limbă:</b> ${escapeHtml(lang.toUpperCase())}`,
          `• <b>Sursă trafic:</b> ${escapeHtml(sourceSummary)}`,
          `• <b>Pagină:</b> ${escapeHtml(pageUrl)}`
        ].join('\n');

        const tgRes = await fetch(
          `https://api.telegram.org/bot${env.TELEGRAM_BOT_TOKEN}/sendMessage`,
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              chat_id: env.TELEGRAM_CHAT_ID,
              text,
              parse_mode: 'HTML',
              disable_web_page_preview: true
            })
          }
        );
        if (tgRes.ok) deliveredVia = 'telegram';
      }

      if (env.WEB3FORMS_ACCESS_KEY) {
        const emailRes = await fetch('https://api.web3forms.com/submit', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            access_key: env.WEB3FORMS_ACCESS_KEY,
            subject: `Solicitare Automacara 25T — ${name} (${phone})`,
            from_name: 'automacara.md Dispecerat',
            name,
            phone,
            format,
            location,
            details
          })
        });
        if (emailRes.ok && deliveredVia === 'workers_log') deliveredVia = 'web3forms';
      }

      return Response.json(
        { ok: true, deliveredVia },
        { status: 200, headers: { ...SECURITY_HEADERS, ...corsHeaders } }
      );
    }

    // 5. Static assets with enforced security headers
    const assetRes = await env.ASSETS.fetch(request);
    const nextHeaders = new Headers(assetRes.headers);
    for (const [k, v] of Object.entries(SECURITY_HEADERS)) {
      nextHeaders.set(k, v);
    }
    return new Response(assetRes.body, {
      status: assetRes.status,
      statusText: assetRes.statusText,
      headers: nextHeaders
    });
  }
};

// Unified analytics, conversion tracking, and UTM attribution engine for automacara.md
// Supports GA4, Google Ads conversions, and Meta Pixel via VITE_* environment variables.
// 100% SSR-safe for static pre-rendering in Node.js (scripts/prerender.ts).

export interface FbqFunction {
  (...args: unknown[]): void;
  callMethod?: (...args: unknown[]) => void;
  queue?: unknown[];
  push?: FbqFunction;
  loaded?: boolean;
  version?: string;
}

declare global {
  interface Window {
    dataLayer?: Record<string, unknown>[];
    gtag?: (...args: unknown[]) => void;
    fbq?: FbqFunction;
    _fbq?: FbqFunction;
  }
}

export const TRACKING_CONFIG = {
  ga4Id: (import.meta.env ? import.meta.env.VITE_GA4_ID : '') || '',
  googleAdsId: (import.meta.env ? import.meta.env.VITE_GOOGLE_ADS_ID : '') || '',
  googleAdsLeadLabel: (import.meta.env ? import.meta.env.VITE_GOOGLE_ADS_LEAD_LABEL : '') || '',
  googleAdsCallLabel: (import.meta.env ? import.meta.env.VITE_GOOGLE_ADS_CALL_LABEL : '') || '',
  metaPixelId: (import.meta.env ? import.meta.env.VITE_META_PIXEL_ID : '') || ''
};

export interface AttributionData {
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

const ATTRIBUTION_STORAGE_KEY = 'automacara_attribution_v1';
const ATTRIBUTION_KEYS = [
  'utm_source',
  'utm_medium',
  'utm_campaign',
  'utm_term',
  'utm_content',
  'gclid',
  'fbclid'
] as const;

let trackingInitialized = false;
let initialPageViewTracked = false;

export function getAttribution(): AttributionData {
  if (typeof window === 'undefined') return {};
  try {
    const raw = window.sessionStorage.getItem(ATTRIBUTION_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as AttributionData;
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

export function captureAttribution(): AttributionData {
  if (typeof window === 'undefined') return {};
  try {
    const existing = getAttribution();
    const params = new URLSearchParams(window.location.search);
    const incoming: AttributionData = {};
    let hasNewCampaignParams = false;

    for (const key of ATTRIBUTION_KEYS) {
      const value = params.get(key)?.trim();
      if (value) {
        incoming[key] = value.slice(0, 120);
        hasNewCampaignParams = true;
      }
    }

    let externalReferrer: string | undefined;
    if (document.referrer) {
      try {
        const refUrl = new URL(document.referrer);
        if (refUrl.hostname && refUrl.hostname !== window.location.hostname) {
          externalReferrer = document.referrer.slice(0, 250);
        }
      } catch {
        // Ignore malformed referrer
      }
    }

    const next: AttributionData = hasNewCampaignParams
      ? {
          ...incoming,
          referrer: externalReferrer || existing.referrer,
          landing_page: window.location.pathname
        }
      : {
          ...existing,
          referrer: existing.referrer || externalReferrer,
          landing_page: existing.landing_page || window.location.pathname
        };

    window.sessionStorage.setItem(ATTRIBUTION_STORAGE_KEY, JSON.stringify(next));
    return next;
  } catch {
    return {};
  }
}

function appendExternalScript(src: string, id: string): void {
  if (typeof document === 'undefined' || document.getElementById(id)) return;
  const script = document.createElement('script');
  script.id = id;
  script.async = true;
  script.src = src;
  document.head.appendChild(script);
}

export function initTracking(): void {
  if (typeof window === 'undefined' || trackingInitialized) return;
  trackingInitialized = true;

  const { ga4Id, googleAdsId, metaPixelId } = TRACKING_CONFIG;

  if (ga4Id || googleAdsId) {
    window.dataLayer = window.dataLayer || [];
    if (typeof window.gtag !== 'function') {
      window.gtag = function gtag(...args: unknown[]) {
        window.dataLayer?.push(args as unknown as Record<string, unknown>);
      };
    }

    const primaryId = ga4Id || googleAdsId;
    appendExternalScript(
      `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(primaryId)}`,
      'automacara-gtag-js'
    );

    window.gtag('js', new Date());
    if (ga4Id) {
      window.gtag('config', ga4Id, { send_page_view: false });
    }
    if (googleAdsId) {
      window.gtag('config', googleAdsId);
    }
  }

  if (metaPixelId) {
    if (typeof window.fbq !== 'function') {
      const fbqShim: FbqFunction = function (...args: unknown[]) {
        if (fbqShim.callMethod) {
          fbqShim.callMethod(...args);
        } else {
          fbqShim.queue?.push(args);
        }
      };
      fbqShim.push = fbqShim;
      fbqShim.loaded = true;
      fbqShim.version = '2.0';
      fbqShim.queue = [];
      window.fbq = fbqShim;
      if (!window._fbq) window._fbq = fbqShim;
    }

    appendExternalScript(
      'https://connect.facebook.net/en_US/fbevents.js',
      'automacara-meta-pixel-js'
    );
    window.fbq('init', metaPixelId);
    window.fbq('track', 'PageView');
  }
}

export function trackPageView(pagePath: string, pageTitle: string): void {
  if (typeof window === 'undefined') return;
  const { ga4Id, metaPixelId } = TRACKING_CONFIG;

  try {
    if (ga4Id && typeof window.gtag === 'function') {
      window.gtag('event', 'page_view', {
        page_path: pagePath,
        page_title: pageTitle
      });
    }

    if (metaPixelId && typeof window.fbq === 'function') {
      if (initialPageViewTracked) {
        window.fbq('track', 'PageView');
      }
      initialPageViewTracked = true;
    }
  } catch {
    // Ignore analytics errors
  }
}

export function trackEvent(eventName: string, params: Record<string, unknown> = {}): void {
  if (typeof window === 'undefined') return;
  try {
    const attribution = getAttribution();
    const enrichedParams: Record<string, unknown> = { ...params };
    if (attribution.utm_source) enrichedParams.utm_source = attribution.utm_source;
    if (attribution.utm_medium) enrichedParams.utm_medium = attribution.utm_medium;
    if (attribution.utm_campaign) enrichedParams.utm_campaign = attribution.utm_campaign;

    window.dataLayer = window.dataLayer || [];
    window.dataLayer.push({ event: eventName, ...enrichedParams });

    if (typeof window.gtag === 'function') {
      window.gtag('event', eventName, enrichedParams);
    }

    const { googleAdsId, googleAdsLeadLabel, googleAdsCallLabel } = TRACKING_CONFIG;

    if (eventName === 'submit_quote_form') {
      if (typeof window.gtag === 'function') {
        window.gtag('event', 'generate_lead', enrichedParams);
        if (googleAdsId && googleAdsLeadLabel) {
          window.gtag('event', 'conversion', {
            send_to: `${googleAdsId}/${googleAdsLeadLabel}`
          });
        }
      }
      if (typeof window.fbq === 'function') {
        window.fbq('track', 'Lead', {
          content_name: String(params.format || 'Automacara 25T'),
          content_category: String(params.location || 'Chisinau')
        });
      }
    } else if (eventName === 'click_phone_primary' || eventName === 'click_phone_secondary') {
      if (typeof window.gtag === 'function' && googleAdsId && googleAdsCallLabel) {
        window.gtag('event', 'conversion', {
          send_to: `${googleAdsId}/${googleAdsCallLabel}`
        });
      }
      if (typeof window.fbq === 'function') {
        window.fbq('track', 'Contact', { content_name: eventName });
      }
    } else if (eventName === 'click_whatsapp' || eventName === 'click_viber') {
      if (typeof window.fbq === 'function') {
        window.fbq('track', 'Contact', { content_name: eventName });
      }
    }
  } catch {
    // Ignore analytics errors
  }
}

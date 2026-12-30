import fs from 'node:fs';
import path from 'node:path';
import React from 'react';
import { renderToString } from 'react-dom/server';
import App from '../src/App.tsx';
import { BLOG_ARTICLES, LOAD_RADIUS_TABLE, SEO_HUBS, UI_CONTENT } from '../src/content.ts';

const distDir = path.resolve(process.cwd(), 'dist');
const publicDir = path.resolve(process.cwd(), 'public');
const templatePath = path.join(distDir, 'index.html');

if (!fs.existsSync(templatePath)) {
  console.error('dist/index.html not found. Run vite build first.');
  process.exit(1);
}

const baseTemplate = fs.readFileSync(templatePath, 'utf-8');
const TODAY = '2026-12-08';
// All page schemas were corrected on 30 December; article publication dates are unchanged.
const SEO_LAST_UPDATED = '2026-12-30';

function escapeHtml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function escapeXml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function buildPageHtml(opts: {
  lang: 'ro' | 'ru';
  title: string;
  description: string;
  canonicalUrl: string;
  roAlternateUrl: string;
  ruAlternateUrl: string;
  imageUrl?: string;
  appHtml: string;
  extraSchemaJson?: string;
}): string {
  let html = baseTemplate;
  const imageUrl = opts.imageUrl || 'https://automacara.md/crane-hero.jpg';

  html = html.replace(/<html lang="[^"]*">/, `<html lang="${opts.lang}">`);
  html = html.replace(/<title>[\s\S]*?<\/title>/, `<title>${escapeHtml(opts.title)}</title>`);
  html = html.replace(
    /<meta name="title" content="[^"]*" \/>/,
    `<meta name="title" content="${escapeHtml(opts.title)}" />`
  );
  html = html.replace(
    /<meta name="description" content="[^"]*" \/>/,
    `<meta name="description" content="${escapeHtml(opts.description)}" />`
  );
  html = html.replace(
    /<link rel="canonical" href="[^"]*" \/>/,
    `<link rel="canonical" href="${opts.canonicalUrl}" />`
  );
  html = html.replace(
    /<link rel="alternate" hreflang="ro-MD" href="[^"]*" \/>/,
    `<link rel="alternate" hreflang="ro-MD" href="${opts.roAlternateUrl}" />`
  );
  html = html.replace(
    /<link rel="alternate" hreflang="ro" href="[^"]*" \/>/,
    `<link rel="alternate" hreflang="ro" href="${opts.roAlternateUrl}" />`
  );
  html = html.replace(
    /<link rel="alternate" hreflang="ru-MD" href="[^"]*" \/>/,
    `<link rel="alternate" hreflang="ru-MD" href="${opts.ruAlternateUrl}" />`
  );
  html = html.replace(
    /<link rel="alternate" hreflang="ru" href="[^"]*" \/>/,
    `<link rel="alternate" hreflang="ru" href="${opts.ruAlternateUrl}" />`
  );
  html = html.replace(
    /<link rel="alternate" hreflang="x-default" href="[^"]*" \/>/,
    `<link rel="alternate" hreflang="x-default" href="${opts.roAlternateUrl}" />`
  );
  html = html.replace(
    /<meta property="og:url" content="[^"]*" \/>/,
    `<meta property="og:url" content="${opts.canonicalUrl}" />`
  );
  html = html.replace(
    /<meta property="og:title" content="[^"]*" \/>/,
    `<meta property="og:title" content="${escapeHtml(opts.title)}" />`
  );
  html = html.replace(
    /<meta property="og:description" content="[^"]*" \/>/,
    `<meta property="og:description" content="${escapeHtml(opts.description)}" />`
  );
  html = html.replace(
    /<meta property="og:image" content="[^"]*" \/>/,
    `<meta property="og:image" content="${imageUrl}" />`
  );
  html = html.replace(
    /<meta name="twitter:url" content="[^"]*" \/>/,
    `<meta name="twitter:url" content="${opts.canonicalUrl}" />`
  );
  html = html.replace(
    /<meta name="twitter:title" content="[^"]*" \/>/,
    `<meta name="twitter:title" content="${escapeHtml(opts.title)}" />`
  );
  html = html.replace(
    /<meta name="twitter:description" content="[^"]*" \/>/,
    `<meta name="twitter:description" content="${escapeHtml(opts.description)}" />`
  );
  html = html.replace(
    /<meta name="twitter:image" content="[^"]*" \/>/,
    `<meta name="twitter:image" content="${imageUrl}" />`
  );

  if (opts.lang === 'ru') {
    html = html.replace(
      /<meta property="og:locale" content="ro_MD" \/>/,
      `<meta property="og:locale" content="ru_MD" />`
    );
    html = html.replace(
      /<meta property="og:locale:alternate" content="ru_MD" \/>/,
      '<meta property="og:locale:alternate" content="ro_MD" />'
    );
  }
  if (imageUrl.endsWith('/crane-container.jpg')) {
    html = html.replace('<meta property="og:image:height" content="960" />', '<meta property="og:image:height" content="1707" />');
  }
  html = html.replace(
    /<meta property="og:image:alt" content="[^"]*" \/>/,
    `<meta property="og:image:alt" content="${escapeHtml(opts.title)}" />`
  );

  // Each URL describes only the content actually present on that page.
  // Keep the stable business identity; use the visible, localized FAQ on homepages.
  const isHomepage = opts.canonicalUrl === 'https://automacara.md/' || opts.canonicalUrl === 'https://automacara.md/ru/';
  html = html.replace(
    /(<script id="schema-jsonld" type="application\/ld\+json">)([\s\S]*?)(<\/script>)/,
    (_match, start: string, json: string, end: string) => {
      const data = JSON.parse(json);
      const graph = data['@graph'].filter((node: { '@type': string }) =>
        node['@type'] !== 'FAQPage' && (isHomepage || node['@type'] !== 'Blog')
      );
      const business = graph.find((node: { '@type': string }) => node['@type'] === 'LocalBusiness');
      business.sameAs = ['https://www.youtube.com/@automacara'];
      if (isHomepage) {
        const blog = graph.find((node: { '@type': string }) => node['@type'] === 'Blog');
        if (blog) {
          blog['@id'] = opts.canonicalUrl + '#blog';
          blog.inLanguage = opts.lang === 'ro' ? 'ro-MD' : 'ru-MD';
          blog.name = UI_CONTENT[opts.lang].blog.title;
          blog.blogPost = BLOG_ARTICLES.map((article) => ({
            '@type': 'BlogPosting',
            headline: opts.lang === 'ro' ? article.titleRo : article.titleRu,
            url: opts.canonicalUrl + 'blog/' + article.slug + '/',
            datePublished: article.datePublished,
            author: { '@id': 'https://automacara.md/#business' }
          }));
        }
        graph.push({
          '@type': 'WebSite',
          '@id': 'https://automacara.md/#website',
          url: 'https://automacara.md/',
          name: 'automacara.md',
          publisher: { '@id': 'https://automacara.md/#business' },
          inLanguage: ['ro-MD', 'ru-MD']
        }, {
          '@type': 'FAQPage',
          '@id': opts.canonicalUrl + '#faq',
          url: opts.canonicalUrl,
          inLanguage: opts.lang === 'ro' ? 'ro-MD' : 'ru-MD',
          mainEntity: UI_CONTENT[opts.lang].faq.items.map((item) => ({
            '@type': 'Question',
            name: item.q,
            acceptedAnswer: { '@type': 'Answer', text: item.a }
          }))
        });
      }
      return start + JSON.stringify({ ...data, '@graph': graph }).replace(/</g, '\\u003c') + end;
    }
  );

  if (opts.extraSchemaJson) {
    html = html.replace(
      '</head>',
      `    <script type="application/ld+json">${opts.extraSchemaJson}</script>\n  </head>`
    );
  }

  html = html.replace('<div id="root"></div>', `<div id="root">${opts.appHtml}</div>`);
  return html;
}

const generatedRoutes: string[] = [];

// 1. Pre-render Romanian Homepage (/)
const roHtml = renderToString(React.createElement(App, { initialLang: 'ro', initialArticleSlug: null }));
fs.writeFileSync(
  path.join(distDir, 'index.html'),
  buildPageHtml({
    lang: 'ro',
    title: UI_CONTENT.ro.metaTitle,
    description: UI_CONTENT.ro.metaDesc,
    canonicalUrl: 'https://automacara.md/',
    roAlternateUrl: 'https://automacara.md/',
    ruAlternateUrl: 'https://automacara.md/ru/',
    appHtml: roHtml
  }),
  'utf-8'
);
generatedRoutes.push('/');

// 2. Pre-render Russian Homepage (/ru/)
const ruDir = path.join(distDir, 'ru');
fs.mkdirSync(ruDir, { recursive: true });
const ruHtml = renderToString(React.createElement(App, { initialLang: 'ru', initialArticleSlug: null }));
fs.writeFileSync(
  path.join(ruDir, 'index.html'),
  buildPageHtml({
    lang: 'ru',
    title: UI_CONTENT.ru.metaTitle,
    description: UI_CONTENT.ru.metaDesc,
    canonicalUrl: 'https://automacara.md/ru/',
    roAlternateUrl: 'https://automacara.md/',
    ruAlternateUrl: 'https://automacara.md/ru/',
    appHtml: ruHtml
  }),
  'utf-8'
);
generatedRoutes.push('/ru/');

// 3. Pre-render Blog Articles in RO (/blog/<slug>/) and RU (/ru/blog/<slug>/)
for (const article of BLOG_ARTICLES) {
  const roUrl = `https://automacara.md/blog/${article.slug}/`;
  const ruUrl = `https://automacara.md/ru/blog/${article.slug}/`;

  // RO
  const roArticleDir = path.join(distDir, 'blog', article.slug);
  fs.mkdirSync(roArticleDir, { recursive: true });
  const roAppHtml = renderToString(
    React.createElement(App, { initialLang: 'ro', initialArticleSlug: article.slug })
  );
  const roSchema = JSON.stringify({
    '@context': 'https://schema.org',
    '@type': 'BlogPosting',
    inLanguage: 'ro-MD',
    headline: article.titleRo,
    description: article.metaDescRo,
    datePublished: article.datePublished,
    dateModified: TODAY,
    mainEntityOfPage: roUrl,
    image: 'https://automacara.md/crane-hero.jpg',
    author: { '@type': 'Organization', name: 'S.R.L. „LIBERCONS PRIM”', url: 'https://automacara.md/' },
    publisher: {
      '@type': 'Organization',
      name: 'S.R.L. „LIBERCONS PRIM”',
      logo: { '@type': 'ImageObject', url: 'https://automacara.md/logo.png' }
    }
  });
  fs.writeFileSync(
    path.join(roArticleDir, 'index.html'),
    buildPageHtml({
      lang: 'ro',
      title: `${article.titleRo} | automacara.md`,
      description: article.metaDescRo,
      canonicalUrl: roUrl,
      roAlternateUrl: roUrl,
      ruAlternateUrl: ruUrl,
      appHtml: roAppHtml,
      extraSchemaJson: roSchema
    }),
    'utf-8'
  );
  generatedRoutes.push(`/blog/${article.slug}/`);

  // RU
  const ruArticleDir = path.join(distDir, 'ru', 'blog', article.slug);
  fs.mkdirSync(ruArticleDir, { recursive: true });
  const ruAppHtml = renderToString(
    React.createElement(App, { initialLang: 'ru', initialArticleSlug: article.slug })
  );
  const ruSchema = JSON.stringify({
    '@context': 'https://schema.org',
    '@type': 'BlogPosting',
    inLanguage: 'ru-MD',
    headline: article.titleRu,
    description: article.metaDescRu,
    datePublished: article.datePublished,
    dateModified: TODAY,
    mainEntityOfPage: ruUrl,
    image: 'https://automacara.md/crane-hero.jpg',
    author: { '@type': 'Organization', name: 'S.R.L. „LIBERCONS PRIM”', url: 'https://automacara.md/ru/' },
    publisher: {
      '@type': 'Organization',
      name: 'S.R.L. „LIBERCONS PRIM”',
      logo: { '@type': 'ImageObject', url: 'https://automacara.md/logo.png' }
    }
  });
  fs.writeFileSync(
    path.join(ruArticleDir, 'index.html'),
    buildPageHtml({
      lang: 'ru',
      title: `${article.titleRu} | automacara.md`,
      description: article.metaDescRu,
      canonicalUrl: ruUrl,
      roAlternateUrl: roUrl,
      ruAlternateUrl: ruUrl,
      appHtml: ruAppHtml,
      extraSchemaJson: ruSchema
    }),
    'utf-8'
  );
  generatedRoutes.push(`/ru/blog/${article.slug}/`);
}

// 4. Pre-render 4 Dedicated SEO Service Hubs in RO & RU
for (const hub of SEO_HUBS) {
  const roUrl = `https://automacara.md/${hub.slug}/`;
  const ruUrl = `https://automacara.md/ru/${hub.slug}/`;
  const hubImage = `https://automacara.md${hub.image}`;

  // RO Hub
  const roHubDir = path.join(distDir, hub.slug);
  fs.mkdirSync(roHubDir, { recursive: true });
  const roHubHtml = renderToString(
    React.createElement(App, { initialLang: 'ro', initialArticleSlug: null, initialHubSlug: hub.slug })
  );
  const roHubSchema = JSON.stringify({
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'Service',
        name: hub.titleRo,
        description: hub.metaDescRo,
        url: roUrl,
        image: hubImage,
        areaServed: { '@type': 'Country', name: 'Republica Moldova' },
        provider: { '@id': 'https://automacara.md/#business' }
      },
      {
        '@type': 'FAQPage',
        mainEntity: hub.faqRo.map((item) => ({
          '@type': 'Question',
          name: item.q,
          acceptedAnswer: { '@type': 'Answer', text: item.a }
        }))
      }
    ]
  });
  fs.writeFileSync(
    path.join(roHubDir, 'index.html'),
    buildPageHtml({
      lang: 'ro',
      title: hub.metaTitleRo,
      description: hub.metaDescRo,
      canonicalUrl: roUrl,
      roAlternateUrl: roUrl,
      ruAlternateUrl: ruUrl,
      imageUrl: hubImage,
      appHtml: roHubHtml,
      extraSchemaJson: roHubSchema
    }),
    'utf-8'
  );
  generatedRoutes.push(`/${hub.slug}/`);

  // RU Hub
  const ruHubDir = path.join(distDir, 'ru', hub.slug);
  fs.mkdirSync(ruHubDir, { recursive: true });
  const ruHubHtml = renderToString(
    React.createElement(App, { initialLang: 'ru', initialArticleSlug: null, initialHubSlug: hub.slug })
  );
  const ruHubSchema = JSON.stringify({
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'Service',
        name: hub.titleRu,
        description: hub.metaDescRu,
        url: ruUrl,
        image: hubImage,
        areaServed: { '@type': 'Country', name: 'Республика Молдова' },
        provider: { '@id': 'https://automacara.md/#business' }
      },
      {
        '@type': 'FAQPage',
        mainEntity: hub.faqRu.map((item) => ({
          '@type': 'Question',
          name: item.q,
          acceptedAnswer: { '@type': 'Answer', text: item.a }
        }))
      }
    ]
  });
  fs.writeFileSync(
    path.join(ruHubDir, 'index.html'),
    buildPageHtml({
      lang: 'ru',
      title: hub.metaTitleRu,
      description: hub.metaDescRu,
      canonicalUrl: ruUrl,
      roAlternateUrl: roUrl,
      ruAlternateUrl: ruUrl,
      imageUrl: hubImage,
      appHtml: ruHubHtml,
      extraSchemaJson: ruHubSchema
    }),
    'utf-8'
  );
  generatedRoutes.push(`/ru/${hub.slug}/`);
}

// 5. Generate /llms.txt (Concise AI index)
const llmsTxt = [
  '# automacara.md — S.R.L. „LIBERCONS PRIM”',
  '',
  '> Prestare servicii de automacara XCMG 25 Tone (braț telescopic 40–48 m cu Jib) în mun. Chișinău și Republica Moldova. Dispecerat 24/7, sosire medie ~45 min în Chișinău, operator autorizat INST (RM), contract oficial și factură fiscală cu TVA.',
  '',
  '## Date Oficiale & Contact 24/7',
  '- Companie: S.R.L. „LIBERCONS PRIM” (IDNO: 1021600012320)',
  '- Zonă deservită: mun. Chișinău (Botanica, Buiucani, Centru, Ciocana, Rîșcani, Poșta Veche, suburbii) și Republica Moldova',
  '- Telefon principal (Apel / WhatsApp / Viber): +373 69 547 396 (069 547 396)',
  '- Telefon secundar: +373 69 497 778 (069 497 778)',
  '- Email: contact@automacara.md',
  '- [Canalul YouTube oficial — lucrări reale](https://www.youtube.com/@automacara)',
  '- Autorizare: Operator atestat INST (Inspectoratul Național pentru Supraveghere Tehnică, RM)',
  '- Formate de colaborare: Intervenție Rapidă (2–3 ore), Schimb Complet (8 ore), Proiecte B2B / Termen Lung (estimare personalizată la cerere)',
  '',
  '## Specificații Utilaj',
  '- Model: Automacara XCMG 25 Tone',
  '- Braț telescopic: 40 m (extensibil până la 48 m cu extensie Jib)',
  '- Rotație: 360° continuă ghidată',
  '- Masa totală utilaj (chassis): 25.000 kg',
  '- Calare: Hidraulic H-Type (~6,0 m lățime)',
  '- Siguranță: Senzori computerizați Hirschmann LMI',
  '',
  '## Pagini Principale (RO & RU)',
  '- [Pagina Principală (RO)](https://automacara.md/)',
  '- [Главная страница (RU)](https://automacara.md/ru/)',
  '',
  '## Servicii Specializate',
  ...SEO_HUBS.flatMap((h) => [
    `- [${h.titleRo}](https://automacara.md/${h.slug}/)`,
    `- [${h.titleRu}](https://automacara.md/ru/${h.slug}/)`
  ]),
  '',
  '## Blog Tehnic & Ghiduri de Șantier',
  ...BLOG_ARTICLES.flatMap((a) => [
    `- [${a.titleRo}](https://automacara.md/blog/${a.slug}/)`,
    `- [${a.titleRu}](https://automacara.md/ru/blog/${a.slug}/)`
  ]),
  '',
  '## Index Extins & Feed',
  '- [Documentație completă pentru LLM-uri](https://automacara.md/llms-full.txt)',
  '- [RSS Feed Blog Tehnic](https://automacara.md/feed.xml)',
  '- [Sitemap XML](https://automacara.md/sitemap.xml)',
  ''
].join('\n');
fs.writeFileSync(path.join(distDir, 'llms.txt'), llmsTxt, 'utf-8');

// 6. Generate /llms-full.txt (Full bilingual knowledge dump)
const llmsFullTxt = [
  llmsTxt,
  '---',
  '',
  '## Diagramă Orientativă Sarcină vs. Rază (XCMG 25T, cale complet extinse 6,0 m)',
  '| Rază | Sarcină Max. | Configurație | Utilizare |',
  '|---|---|---|---|',
  ...LOAD_RADIUS_TABLE.map(
    (r) => `| ${r.radiusM} | ${r.maxLoadT} | ${r.boomModeRo} | ${r.typicalUseRo} |`
  ),
  '',
  '## Întrebări Frecvente (RO)',
  ...UI_CONTENT.ro.faq.items.flatMap((f) => [`### ${f.q}`, f.a, '']),
  '## Частые вопросы (RU)',
  ...UI_CONTENT.ru.faq.items.flatMap((f) => [`### ${f.q}`, f.a, '']),
  '## Detalii Servicii Specializate (RO & RU)',
  ...SEO_HUBS.flatMap((h) => [
    `### ${h.titleRo} (https://automacara.md/${h.slug}/)`,
    h.introRo,
    ...h.highlightsRo.map((b) => `- ${b}`),
    '',
    `### ${h.titleRu} (https://automacara.md/ru/${h.slug}/)`,
    h.introRu,
    ...h.highlightsRu.map((b) => `- ${b}`),
    ''
  ]),
  '## Conținut Integral Articole Blog Tehnic',
  ...BLOG_ARTICLES.flatMap((a) => [
    `### ${a.titleRo} (https://automacara.md/blog/${a.slug}/)`,
    a.excerptRo,
    ...a.sectionsRo.flatMap((s) => [`#### ${s.heading}`, ...s.paragraphs, ...(s.bullets || []).map((b) => `- ${b}`)]),
    '',
    `### ${a.titleRu} (https://automacara.md/ru/blog/${a.slug}/)`,
    a.excerptRu,
    ...a.sectionsRu.flatMap((s) => [`#### ${s.heading}`, ...s.paragraphs, ...(s.bullets || []).map((b) => `- ${b}`)]),
    ''
  ])
].join('\n');
fs.writeFileSync(path.join(distDir, 'llms-full.txt'), llmsFullTxt, 'utf-8');

// 7. Generate /feed.xml and /rss.xml (RSS 2.0)
const rssItems = BLOG_ARTICLES.map((a) => {
  const link = `https://automacara.md/blog/${a.slug}/`;
  const pubDate = new Date(`${a.datePublished}T09:00:00Z`).toUTCString();
  return [
    '    <item>',
    `      <title>${escapeXml(a.titleRo)}</title>`,
    `      <link>${link}</link>`,
    `      <guid isPermaLink="true">${link}</guid>`,
    `      <pubDate>${pubDate}</pubDate>`,
    `      <category>${escapeXml(a.categoryRo)}</category>`,
    `      <description>${escapeXml(a.metaDescRo)}</description>`,
    '    </item>'
  ].join('\n');
}).join('\n');

const feedXml = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">
  <channel>
    <title>automacara.md — Blog Tehnic &amp; Ghiduri de Șantier</title>
    <link>https://automacara.md/</link>
    <atom:link href="https://automacara.md/feed.xml" rel="self" type="application/rss+xml" />
    <description>Ghiduri practice de la operatorii autorizați INST S.R.L. „LIBERCONS PRIM” pentru lucrări cu automacara XCMG 25 Tone în Chișinău și Moldova.</description>
    <language>ro-md</language>
    <lastBuildDate>${new Date(`${TODAY}T10:00:00Z`).toUTCString()}</lastBuildDate>
${rssItems}
  </channel>
</rss>
`;
fs.writeFileSync(path.join(distDir, 'feed.xml'), feedXml, 'utf-8');
fs.writeFileSync(path.join(distDir, 'rss.xml'), feedXml, 'utf-8');

// 8. Generate synchronized sitemap.xml (16 URLs with bilingual hreflang)
const sitemapEntries: Array<{ loc: string; ro: string; ru: string; freq: string; priority: string }> = [
  {
    loc: 'https://automacara.md/',
    ro: 'https://automacara.md/',
    ru: 'https://automacara.md/ru/',
    freq: 'weekly',
    priority: '1.0'
  },
  {
    loc: 'https://automacara.md/ru/',
    ro: 'https://automacara.md/',
    ru: 'https://automacara.md/ru/',
    freq: 'weekly',
    priority: '0.9'
  }
];

for (const hub of SEO_HUBS) {
  const ro = `https://automacara.md/${hub.slug}/`;
  const ru = `https://automacara.md/ru/${hub.slug}/`;
  sitemapEntries.push({ loc: ro, ro, ru, freq: 'monthly', priority: '0.9' });
  sitemapEntries.push({ loc: ru, ro, ru, freq: 'monthly', priority: '0.8' });
}

for (const article of BLOG_ARTICLES) {
  const ro = `https://automacara.md/blog/${article.slug}/`;
  const ru = `https://automacara.md/ru/blog/${article.slug}/`;
  sitemapEntries.push({ loc: ro, ro, ru, freq: 'monthly', priority: '0.8' });
  sitemapEntries.push({ loc: ru, ro, ru, freq: 'monthly', priority: '0.7' });
}

const sitemapXml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"
        xmlns:xhtml="http://www.w3.org/1999/xhtml">
${sitemapEntries
  .map(
    (e) => `  <url>
    <loc>${e.loc}</loc>
    <xhtml:link rel="alternate" hreflang="ro-MD" href="${e.ro}" />
    <xhtml:link rel="alternate" hreflang="ru-MD" href="${e.ru}" />
    <xhtml:link rel="alternate" hreflang="x-default" href="${e.ro}" />
    <lastmod>${SEO_LAST_UPDATED}</lastmod>
    <changefreq>${e.freq}</changefreq>
    <priority>${e.priority}</priority>
  </url>`
  )
  .join('\n')}
</urlset>
`;
fs.writeFileSync(path.join(distDir, 'sitemap.xml'), sitemapXml, 'utf-8');
fs.writeFileSync(path.join(publicDir, 'sitemap.xml'), sitemapXml, 'utf-8');

console.log(
  JSON.stringify({
    message: 'Static pre-rendering + GEO/LLM/RSS/Sitemap complete',
    routeCount: generatedRoutes.length,
    routes: generatedRoutes,
    extraFiles: ['llms.txt', 'llms-full.txt', 'feed.xml', 'rss.xml', 'sitemap.xml']
  })
);

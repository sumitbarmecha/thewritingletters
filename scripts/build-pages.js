#!/usr/bin/env node
/**
 * build-pages.js - pre-renders the SEO layer of the static site. No dependencies.
 *
 *   node scripts/build-pages.js
 *
 * Source of truth (edit these, then re-run this script):
 *   index.html / collection.html / product.html   page templates (layout + scripts)
 *   data/site.json                                brand, contact, FAQ, siteUrl
 *   data/products.json, data/collections.json     written by scripts/export-shopify.js
 *   data/seo.json                                 hand-written titles, meta descriptions, copy
 *
 * Output (all generated, safe to delete and rebuild):
 *   collections/<handle>/index.html               one page per collection
 *   products/<handle>/index.html                  one page per visible product
 *   index.html                                    the home page head/JSON-LD is refreshed in place
 *   404.html, sitemap.xml, robots.txt, _redirects
 *
 * Every generated page carries, in the raw HTML (no JavaScript needed to read it):
 *   <title>, meta description, canonical, hreflang, robots, Open Graph, Twitter card,
 *   JSON-LD (Organization, WebSite, WebPage, BreadcrumbList, CollectionPage + ItemList,
 *   Product, VideoObject, FAQPage), one <h1>, a crawlable text fallback of the page body
 *   and a link list of every collection. The interactive page (js/*.js) replaces the fallback.
 */
'use strict';
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const read = (f) => fs.readFileSync(path.join(ROOT, f), 'utf8');
const readJson = (f) => JSON.parse(read(f));
const write = (f, text) => {
  const full = path.join(ROOT, f);
  fs.mkdirSync(path.dirname(full), { recursive: true });
  fs.writeFileSync(full, text);
};

/* ------------------------------------------------------------------ data */
const site = readJson('data/site.json');
const products = readJson('data/products.json').products.filter((p) => !p.hidden);
const collections = readJson('data/collections.json').collections;
const seo = fs.existsSync(path.join(ROOT, 'data/seo.json')) ? readJson('data/seo.json') : {};

const ORIGIN = String(site.siteUrl || '').replace(/\/+$/, '');
if (!ORIGIN) { console.error('data/site.json needs "siteUrl"'); process.exit(1); }
const BRAND = site.name || 'The Writing Letters';
const PHONE_E164 = '+' + String(site.whatsappNumber || '').replace(/\D/g, '');
const THEME_COLOR = '#1e4342';

/* --------------------------------------------------------------- helpers */
const esc = (s) => String(s == null ? '' : s)
  .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const plain = (html) => String(html || '').replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ').trim();
const abs = (p) => (/^https?:\/\//.test(p) ? p : ORIGIN + '/' + String(p).replace(/^\/+/, '').split('/').map(encodeURIComponent).join('/'));
const collectionPath = (h) => 'collections/' + encodeURIComponent(h) + '/';
const productPath = (h) => 'products/' + encodeURIComponent(h) + '/';
const urlOf = (rel) => ORIGIN + '/' + rel;
const isRaster = (src) => /\.(jpe?g|png|webp)$/i.test(src || '');
const waUrl = (text) => 'https://wa.me/' + site.whatsappNumber + '?text=' + encodeURIComponent(text);
const byHandle = (list) => Object.fromEntries(list.map((x) => [x.handle, x]));
const P = byHandle(products);
const C = byHandle(collections);
const isoDate = (s) => (s ? String(s).slice(0, 10) : undefined);
const clip = (s, n) => (s.length <= n ? s : s.slice(0, n - 1).replace(/\s+\S*$/, '') + '\u2026');

function fullTitle(t) {
  t = String(t || '').trim();
  return /writing letters/i.test(t) ? t : t + ' | ' + BRAND;
}
// Safe to embed inside <script type="application/ld+json">
const ld = (obj) => '<script type="application/ld+json">' + JSON.stringify(obj).replace(/</g, '\\u003c').replace(/>/g, '\\u003e').replace(/&/g, '\\u0026') + '</script>';

function copyForCollection(c) {
  const s = (seo.collections || {})[c.handle] || {};
  return { title: s.title || c.title, meta: s.metaDescription || plain(c.description), description: s.description || plain(c.description) };
}
function copyForProduct(p) {
  const s = (seo.products || {})[p.handle] || {};
  const paras = s.description && s.description.length ? s.description : [plain(p.description)];
  return { title: s.title || p.title, meta: s.metaDescription || clip(plain(paras.join(' ')), 158), paragraphs: paras };
}
// First collection that is a real category (not the "trendy" edit) - used for breadcrumb + product category
function primaryCollection(p) {
  const h = (p.collections || []).filter((x) => x !== 'trendy-collections')[0];
  return h ? C[h] : null;
}
function firstGalleryImage(p) {
  const m = (p.media || []).filter((x) => x.type === 'image' && x.src)[0] || (p.images || [])[0];
  return m || null;
}
// Social scrapers do not render AVIF: prefer the first jpg/png/webp
function shareImage(p) {
  const list = [].concat((p.images || []), (p.media || []).filter((m) => m.type === 'image'));
  return list.filter((i) => isRaster(i.src))[0] || null;
}

/* ----------------------------------------------------------- JSON-LD graph */
const ID = {
  org: ORIGIN + '/#organization',
  web: ORIGIN + '/#website',
  logo: ORIGIN + '/#logo',
  founder: ORIGIN + '/#founder'
};

function organization() {
  const sameAs = [].concat((site.social || []).map((s) => s.url), site.instagram && site.instagram.url ? [site.instagram.url] : []);
  const menuCols = collections.filter((c) => c.inMenu);
  return {
    '@type': 'Organization',
    '@id': ID.org,
    name: BRAND,
    alternateName: 'The Writing Letters by Sakshi Barmecha Kothari',
    url: ORIGIN + '/',
    description: (seo.home && seo.home.metaDescription) || site.tagline,
    logo: { '@type': 'ImageObject', '@id': ID.logo, url: abs(site.logo), contentUrl: abs(site.logo), caption: BRAND },
    image: abs(site.logo),
    email: site.email,
    telephone: PHONE_E164,
    founder: { '@type': 'Person', '@id': ID.founder, name: site.founder || 'Sakshi Barmecha Kothari', jobTitle: 'Calligrapher & Engraving Artist' },
    areaServed: { '@type': 'Country', name: 'India' },
    knowsAbout: ['Calligraphy', 'Hand engraving', 'Personalised gifts', 'Wedding invitations', 'Gold foiling', 'Nameplates'],
    sameAs: Array.from(new Set(sameAs)),
    contactPoint: [{
      '@type': 'ContactPoint',
      contactType: 'customer service',
      telephone: PHONE_E164,
      email: site.email,
      areaServed: 'IN',
      availableLanguage: ['English', 'Hindi'],
      url: waUrl(site.whatsapp.general)
    }],
    hasOfferCatalog: {
      '@type': 'OfferCatalog',
      name: BRAND + ' collections',
      itemListElement: menuCols.map((c) => ({ '@type': 'OfferCatalog', name: c.title, url: urlOf(collectionPath(c.handle)) }))
    }
  };
}
function website() {
  return { '@type': 'WebSite', '@id': ID.web, url: ORIGIN + '/', name: BRAND, description: site.tagline, inLanguage: 'en-IN', publisher: { '@id': ID.org } };
}
function breadcrumb(pageUrl, trail) {
  return {
    '@type': 'BreadcrumbList',
    '@id': pageUrl + '#breadcrumb',
    itemListElement: trail.map((t, i) => {
      const li = { '@type': 'ListItem', position: i + 1, name: t.name };
      if (t.url) li.item = t.url;
      return li;
    })
  };
}

/* -------------------------------------------------------------- <head> SEO */
function headBlock(o) {
  const t = fullTitle(o.title);
  const lines = [
    '<title>' + esc(t) + '</title>',
    '<meta name="description" content="' + esc(o.description) + '">',
    '<link rel="canonical" href="' + esc(o.url) + '">',
    '<meta name="robots" content="' + (o.noindex ? 'noindex,follow' : 'index,follow,max-image-preview:large,max-snippet:-1,max-video-preview:-1') + '">'
  ];
  if (!o.noindex) {
    lines.push(
      '<link rel="alternate" hreflang="en-IN" href="' + esc(o.url) + '">',
      '<link rel="alternate" hreflang="x-default" href="' + esc(o.url) + '">'
    );
  }
  lines.push(
    '<meta name="author" content="' + esc(site.founder || BRAND) + '">',
    '<meta name="theme-color" content="' + THEME_COLOR + '">',
    '<meta name="format-detection" content="telephone=no">'
  );
  if (!o.noindex) {
    lines.push(
      '<meta property="og:site_name" content="' + esc(BRAND) + '">',
      '<meta property="og:locale" content="en_IN">',
      '<meta property="og:type" content="' + (o.ogType || 'website') + '">',
      '<meta property="og:title" content="' + esc(t) + '">',
      '<meta property="og:description" content="' + esc(o.description) + '">',
      '<meta property="og:url" content="' + esc(o.url) + '">'
    );
    if (o.image) {
      lines.push('<meta property="og:image" content="' + esc(abs(o.image.src)) + '">');
      if (o.image.width && o.image.height) {
        lines.push('<meta property="og:image:width" content="' + o.image.width + '">', '<meta property="og:image:height" content="' + o.image.height + '">');
      }
      lines.push('<meta property="og:image:alt" content="' + esc(o.image.alt || o.title) + '">');
    }
    lines.push(
      '<meta name="twitter:card" content="' + (o.image ? 'summary_large_image' : 'summary') + '">',
      '<meta name="twitter:title" content="' + esc(t) + '">',
      '<meta name="twitter:description" content="' + esc(o.description) + '">'
    );
    if (o.image) lines.push('<meta name="twitter:image" content="' + esc(abs(o.image.src)) + '">');
  }
  if (o.preload) lines.push('<link rel="preload" as="image" href="' + esc(o.preload) + '" fetchpriority="high">');
  (o.jsonld || []).forEach((g) => lines.push(ld(g)));
  return lines.map((l) => '  ' + l).join('\n') + '\n';
}

/* ------------------------------------------------- crawlable page fragments */
function staticNav() {
  const items = [{ href: './', label: 'Home' }]
    .concat(collections.filter((c) => c.inMenu).map((c) => ({ href: collectionPath(c.handle), label: c.title })))
    .concat([{ href: './#about', label: 'Our Story' }, { href: './#contact', label: 'Contact' }]);
  return '<nav class="twl-static-nav" aria-label="Main"><ul>' +
    items.map((i) => '<li><a href="' + esc(i.href) + '">' + esc(i.label) + '</a></li>').join('') + '</ul></nav>';
}
function crumbHtml(trail) {
  return '<nav aria-label="Breadcrumb"><ol class="twl-crumbs" style="list-style:none;padding:0;margin:0 0 20px;display:flex;gap:8px;flex-wrap:wrap;font-size:13px">' +
    trail.map((t, i) => '<li>' + (t.href ? '<a href="' + esc(t.href) + '">' + esc(t.name) + '</a>' : '<span aria-current="page">' + esc(t.name) + '</span>') + (i < trail.length - 1 ? ' /' : '') + '</li>').join('') +
    '</ol></nav>';
}
function collectionFallback(c, copy) {
  const list = (c.products || []).map((h) => P[h]).filter(Boolean);
  return '<div class="container twl-prerender"><div class="text-center">' +
    crumbHtml([{ name: 'Home', href: './' }, { name: c.title }]) +
    '<h1 class="h1">' + esc(c.title) + '</h1><p>' + esc(copy.description) + '</p></div>' +
    '<ul>' + list.map((p) => '<li><a href="' + esc(productPath(p.handle)) + '">' + esc(p.title) + '</a></li>').join('') + '</ul></div>';
}
function productFallback(p, copy) {
  const col = primaryCollection(p);
  const img = firstGalleryImage(p);
  const trail = [{ name: 'Home', href: './' }];
  if (col) trail.push({ name: col.title, href: collectionPath(col.handle) });
  trail.push({ name: p.title });
  return '<div class="container twl-prerender">' + crumbHtml(trail) +
    '<h1 class="h2">' + esc(p.title) + '</h1>' +
    (img ? '<p><img src="' + esc(img.src) + '" alt="' + esc(img.alt || p.title) + '" width="' + (img.width || '') + '" height="' + (img.height || '') + '" style="max-width:420px;width:100%;height:auto"></p>' : '') +
    copy.paragraphs.map((t) => '<p>' + esc(t) + '</p>').join('') +
    '<p><a href="' + esc(waUrl((p.whatsappMessage || site.whatsapp.product).replace('{title}', p.title))) + '" rel="noopener">Message us on WhatsApp</a></p></div>';
}

/* ------------------------------------------------------------ page builders */
function inject(tpl, parts) {
  let out = tpl;
  const swap = (name, html) => {
    const re = new RegExp('<!--' + name + '-->[\\s\\S]*?<!--/' + name + '-->');
    if (!re.test(out)) throw new Error('template is missing marker <!--' + name + '-->');
    out = out.replace(re, () => '<!--' + name + '-->' + html + '<!--/' + name + '-->');
  };
  if (parts.head != null) swap('seo:head', '\n' + parts.head);
  if (parts.nav != null) swap('seo:nav', parts.nav);
  if (parts.content != null) swap('seo:content', parts.content);
  if (parts.body) {
    out = out.replace(/<body([^>]*)>/, (m, attrs) => {
      attrs = attrs.replace(/\sdata-(handle|prerendered)="[^"]*"/g, '').replace(/\sdata-prerendered/g, '');
      return '<body' + attrs + ' ' + parts.body + '>';
    });
  }
  return out;
}

function buildCollection(c, tpl) {
  const copy = copyForCollection(c);
  const rel = collectionPath(c.handle);
  const url = urlOf(rel);
  const list = (c.products || []).map((h) => P[h]).filter(Boolean);
  const heroImg = c.image ? { src: c.image, width: c.imageInfo && c.imageInfo.width, height: c.imageInfo && c.imageInfo.height, alt: (c.imageInfo && c.imageInfo.alt) || c.title } : null;
  const og = heroImg && isRaster(heroImg.src) ? heroImg : (list.map(shareImage).filter(Boolean)[0] || null);
  const trail = [{ name: 'Home', url: ORIGIN + '/' }, { name: c.title, url }];
  const graph = {
    '@context': 'https://schema.org',
    '@graph': [
      organization(),
      website(),
      {
        '@type': 'CollectionPage',
        '@id': url + '#webpage',
        url,
        name: fullTitle(copy.title),
        headline: c.title,
        description: copy.meta,
        inLanguage: 'en-IN',
        isPartOf: { '@id': ID.web },
        about: { '@id': ID.org },
        breadcrumb: { '@id': url + '#breadcrumb' },
        primaryImageOfPage: heroImg ? { '@type': 'ImageObject', url: abs(heroImg.src), width: heroImg.width, height: heroImg.height } : undefined,
        dateModified: c.updatedAt,
        mainEntity: { '@id': url + '#items' }
      },
      breadcrumb(url, trail),
      {
        '@type': 'ItemList',
        '@id': url + '#items',
        name: c.title,
        numberOfItems: list.length,
        itemListElement: list.map((p, i) => {
          const im = firstGalleryImage(p);
          return { '@type': 'ListItem', position: i + 1, url: urlOf(productPath(p.handle)), name: p.title, image: im ? abs(im.src) : undefined };
        })
      }
    ]
  };
  return inject(tpl, {
    head: headBlock({
      title: copy.title, description: copy.meta, url, image: og,
      preload: heroImg ? heroImg.src : null, jsonld: [graph]
    }),
    nav: staticNav(),
    content: collectionFallback(c, copy),
    body: 'data-handle="' + esc(c.handle) + '" data-prerendered'
  });
}

function buildProduct(p, tpl) {
  const copy = copyForProduct(p);
  const rel = productPath(p.handle);
  const url = urlOf(rel);
  const col = primaryCollection(p);
  const first = firstGalleryImage(p);
  // Share card image: own jpg/png/webp, else the video poster, else the collection banner (AVIF is not shown by social apps)
  const poster = (p.videos || []).filter((v) => isRaster(v.poster)).map((v) => ({ src: v.poster, width: v.width, height: v.height, alt: p.title }))[0];
  const og = shareImage(p) || poster || (col && isRaster(col.image) ? { src: col.image, width: col.imageInfo && col.imageInfo.width, height: col.imageInfo && col.imageInfo.height, alt: col.title } : null);
  const trail = [{ name: 'Home', url: ORIGIN + '/' }];
  if (col) trail.push({ name: col.title, url: urlOf(collectionPath(col.handle)) });
  trail.push({ name: p.title, url });

  const images = (p.images || []).filter((i) => i.src).map((i) => abs(i.src));
  const description = copy.paragraphs.join(' ');
  const graph = [
    organization(),
    website(),
    {
      '@type': 'WebPage',
      '@id': url + '#webpage',
      url,
      name: fullTitle(copy.title),
      description: copy.meta,
      inLanguage: 'en-IN',
      isPartOf: { '@id': ID.web },
      breadcrumb: { '@id': url + '#breadcrumb' },
      primaryImageOfPage: first ? { '@type': 'ImageObject', url: abs(first.src) } : undefined,
      mainEntity: { '@id': url + '#product' },
      dateModified: p.updatedAt
    },
    breadcrumb(url, trail),
    {
      // No "offers": products here are made to order and quoted on WhatsApp, there is no price to publish
      '@type': 'Product',
      '@id': url + '#product',
      url,
      name: p.title,
      description,
      image: images,
      brand: { '@type': 'Brand', name: BRAND },
      manufacturer: { '@id': ID.org },
      category: col ? col.title : undefined,
      inLanguage: 'en-IN',
      mainEntityOfPage: { '@id': url + '#webpage' }
    }
  ];
  (p.videos || []).forEach((v, i) => {
    if (!v.src) return;
    graph.push({
      '@type': 'VideoObject',
      '@id': url + '#video-' + (i + 1),
      name: p.title + ' - ' + BRAND,
      description: clip(copy.meta, 300),
      thumbnailUrl: v.poster ? abs(v.poster) : (first ? abs(first.src) : undefined),
      contentUrl: abs(v.src),
      uploadDate: p.publishedAt || p.updatedAt,
      width: v.width,
      height: v.height,
      inLanguage: 'en-IN'
    });
  });
  const faq = site.faq && site.faq.items;
  if (faq && faq.length) {
    graph.push({
      '@type': 'FAQPage',
      '@id': url + '#faq',
      mainEntity: faq.map((f) => ({ '@type': 'Question', name: f.q, acceptedAnswer: { '@type': 'Answer', text: plain(f.a) } }))
    });
  }
  return inject(tpl, {
    head: headBlock({
      title: copy.title, description: copy.meta, url, image: og, ogType: 'website',
      preload: first && !/\.avif$/i.test(first.src) ? first.src : null,
      jsonld: [{ '@context': 'https://schema.org', '@graph': graph }]
    }),
    nav: staticNav(),
    content: productFallback(p, copy),
    body: 'data-handle="' + esc(p.handle) + '" data-prerendered'
  });
}

function buildHome(tpl) {
  const home = seo.home || {};
  const title = home.title || BRAND;
  const desc = home.metaDescription || site.tagline;
  const url = ORIGIN + '/';
  const heroMatch = tpl.match(/<img src="([^"]+)"[^>]*data-img/);
  const hero = heroMatch ? { src: heroMatch[1], alt: BRAND + ' - calligraphy and engraving studio' } : null;
  const graph = {
    '@context': 'https://schema.org',
    '@graph': [
      organization(),
      website(),
      {
        '@type': 'WebPage', '@id': url + '#webpage', url, name: fullTitle(title), description: desc, inLanguage: 'en-IN',
        isPartOf: { '@id': ID.web }, about: { '@id': ID.org },
        primaryImageOfPage: hero ? { '@type': 'ImageObject', url: abs(hero.src) } : undefined
      },
      {
        '@type': 'ItemList', '@id': url + '#collections', name: BRAND + ' collections',
        itemListElement: collections.filter((c) => c.inMenu).map((c, i) => ({ '@type': 'ListItem', position: i + 1, url: urlOf(collectionPath(c.handle)), name: c.title }))
      }
    ]
  };
  let out = inject(tpl, {
    head: headBlock({ title, description: desc, url, image: hero && isRaster(hero.src) ? hero : null, preload: hero && isRaster(hero.src) ? hero.src : null, jsonld: [graph] }),
    nav: staticNav(),
    body: 'data-prerendered'
  });
  // Performance: first image is the LCP (eager + high priority), every other image is lazy
  let n = 0;
  out = out.replace(/<img\b([^>]*?)>/g, (m, attrs) => {
    n++;
    attrs = attrs.replace(/\s(loading|decoding|fetchpriority)="[^"]*"/g, '');
    return '<img' + attrs + (n === 1 ? ' loading="eager" fetchpriority="high"' : ' loading="lazy" decoding="async"') + '>';
  });
  return out;
}

function build404(tpl) {
  const content = '<div class="container text-center py-5 my-5"><h1 class="h2">Page not found</h1>' +
    '<p>The page you are looking for does not exist or has moved.</p><p><a class="btn" href="./">Back to home</a></p></div>';
  let out = tpl.replace(/<!--seo:head-->[\s\S]*?<!--\/seo:head-->/, () =>
    '<!--seo:head-->\n  <title>Page not found | ' + esc(BRAND) + '</title>\n  <meta name="robots" content="noindex,follow">\n  <meta name="theme-color" content="' + THEME_COLOR + '">\n  <!--/seo:head-->');
  out = out.replace(/<!--seo:nav-->[\s\S]*?<!--\/seo:nav-->/, '');
  out = out.replace(/<div id="collection-root">[\s\S]*?<\/div>\s*<\/main>/, () => content + '\n    </main>');
  out = out.replace(/<script src="js\/collection\.js[^"]*"><\/script>\s*/, '');
  return out;
}

/* -------------------------------------------------- sitemap / robots / redirects */
function sitemap() {
  const x = (s) => esc(s);
  const urls = [];
  urls.push({ loc: ORIGIN + '/', priority: '1.0', freq: 'weekly', images: [] });
  collections.forEach((c) => {
    urls.push({
      loc: urlOf(collectionPath(c.handle)), lastmod: isoDate(c.updatedAt), priority: '0.8', freq: 'weekly',
      images: c.image ? [{ loc: abs(c.image), title: c.title }] : []
    });
  });
  products.forEach((p) => {
    urls.push({
      loc: urlOf(productPath(p.handle)), lastmod: isoDate(p.updatedAt), priority: '0.7', freq: 'monthly',
      images: (p.images || []).filter((i) => i.src).map((i) => ({ loc: abs(i.src), title: i.alt || p.title })),
      videos: (p.videos || []).filter((v) => v.src).map((v) => ({ v, p }))
    });
  });
  const body = urls.map((u) => {
    let s = '  <url>\n    <loc>' + x(u.loc) + '</loc>\n';
    if (u.lastmod) s += '    <lastmod>' + u.lastmod + '</lastmod>\n';
    s += '    <changefreq>' + u.freq + '</changefreq>\n    <priority>' + u.priority + '</priority>\n';
    (u.images || []).forEach((i) => { s += '    <image:image><image:loc>' + x(i.loc) + '</image:loc><image:title>' + x(i.title) + '</image:title></image:image>\n'; });
    (u.videos || []).forEach(({ v, p }) => {
      const copy = copyForProduct(p);
      s += '    <video:video><video:thumbnail_loc>' + x(abs(v.poster || (firstGalleryImage(p) || {}).src || site.logo)) + '</video:thumbnail_loc>' +
        '<video:title>' + x(p.title + ' - ' + BRAND) + '</video:title><video:description>' + x(clip(copy.meta, 300)) + '</video:description>' +
        '<video:content_loc>' + x(abs(v.src)) + '</video:content_loc></video:video>\n';
    });
    return s + '  </url>';
  }).join('\n');
  return '<?xml version="1.0" encoding="UTF-8"?>\n' +
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1" xmlns:video="http://www.google.com/schemas/sitemap-video/1.1">\n' + body + '\n</urlset>\n';
}
function robots() {
  return [
    'User-agent: *',
    'Allow: /',
    '# Build/working files and unfinished templates',
    'Disallow: /scripts/',
    'Disallow: /export/',
    'Disallow: /_ref/',
    'Disallow: /collection.html',
    'Disallow: /product.html',
    'Disallow: /404.html',
    '',
    'Sitemap: ' + ORIGIN + '/sitemap.xml',
    ''
  ].join('\n');
}
function redirects() {
  // Netlify / Cloudflare Pages format. Old template URLs and .html links go to the clean pages.
  const lines = ['# Generated by scripts/build-pages.js'];
  lines.push('/index.html  /  301');
  collections.forEach((c) => lines.push('/collections/' + c.handle + '.html  /' + collectionPath(c.handle) + '  301'));
  products.forEach((p) => lines.push('/products/' + p.handle + '.html  /' + productPath(p.handle) + '  301'));
  return lines.join('\n') + '\n';
}

/* ------------------------------------------------------------------- run */
// Cache-busting: ?v=<hash of every local css/js file>, so a deploy never serves stale styles or scripts
function assetVersion() {
  const crypto = require('crypto');
  const h = crypto.createHash('md5');
  ['css', 'js'].forEach((d) => {
    fs.readdirSync(path.join(ROOT, d)).sort().forEach((f) => { if (/\.(css|js)$/.test(f)) h.update(f).update(fs.readFileSync(path.join(ROOT, d, f))); });
  });
  return h.digest('hex').slice(0, 8);
}

function main() {
  const ver = assetVersion();
  const bust = (t) => t.replace(/((?:css|js)\/[\w.-]+\.(?:css|js))\?v=\w+/g, '$1?v=' + ver);
  const tplCollection = bust(read('collection.html'));
  const tplProduct = bust(read('product.html'));
  const tplHome = bust(read('index.html'));
  write('collection.html', tplCollection);
  write('product.html', tplProduct);

  // clean previously generated folders so deleted products do not linger
  ['collections', 'products'].forEach((d) => fs.rmSync(path.join(ROOT, d), { recursive: true, force: true }));

  collections.forEach((c) => write(collectionPath(c.handle) + 'index.html', buildCollection(c, tplCollection)));
  products.forEach((p) => write(productPath(p.handle) + 'index.html', buildProduct(p, tplProduct)));
  write('index.html', buildHome(tplHome));
  write('404.html', build404(tplCollection));
  write('sitemap.xml', sitemap());
  write('robots.txt', robots());
  write('_redirects', redirects());

  console.log('Built: ' + collections.length + ' collection pages, ' + products.length + ' product pages, home, 404, sitemap.xml, robots.txt, _redirects');
  console.log('Site URL: ' + ORIGIN + ' | asset version: ' + ver);
}
main();

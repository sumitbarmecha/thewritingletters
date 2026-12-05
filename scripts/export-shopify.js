#!/usr/bin/env node
/**
 * Shopify -> static HTML project exporter (read-only).
 *
 * Pulls everything needed to rebuild the storefront as a static site:
 *   data/products.json        products (+ images, variants, videos, metafields)   -> used by the site
 *   data/collections.json     collections (+ product handles, menu flag)          -> used by the site
 *   data/pages.json           store pages (About, Contact, ...)
 *   data/blogs.json           blog articles
 *   data/metaobjects.json     metaobject definitions + entries (testimonials, FAQs, ...)
 *   data/theme-content.json   homepage / template / header / footer content from the live theme,
 *                             with image + video references already pointing at local files
 *   data/site.export.json     shop name, email, brand, logo, social links
 *   assets/images/...         every image, saved under its original Shopify filename
 *   assets/videos/...         every video
 *   export/                   raw dumps (shop, menus, files list, the whole theme source)
 *
 * It NEVER writes to Shopify and never touches data/site.json (that file is hand-curated:
 * WhatsApp templates, services, testimonials, home layout).
 *
 * Setup:   copy scripts/.env.example to scripts/.env and fill it in.
 * Run:     node scripts/export-shopify.js
 * Options: --only=products,collections,files,theme,menus,pages,blogs,metaobjects,shop
 *          --skip-images        write JSON only, download nothing
 *          --force              re-download files that already exist
 *          --include-drafts     also export draft / archived products
 *          --with-prices        keep variant prices in products.json (off by default: static site)
 *          --all-files          also download the whole Files library into export/files/
 *          --exclude-collections=frontpage,other-handle
 *          --menu=main-menu     which menu decides the "inMenu" collections
 */
'use strict';

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { pipeline } = require('stream/promises');
const { Readable } = require('stream');

const ROOT = path.resolve(__dirname, '..');
const DATA_DIR = path.join(ROOT, 'data');
const EXPORT_DIR = path.join(ROOT, 'export');

const REQUIRED_SCOPES = [
  'read_products', 'read_files', 'read_content', 'read_online_store_navigation',
  'read_metaobjects', 'read_metaobject_definitions', 'read_themes'
];

const ALL_SECTIONS = ['shop', 'files', 'theme', 'menus', 'collections', 'products', 'pages', 'blogs', 'metaobjects'];

// ----------------------------------------------------------------------------
// small helpers
// ----------------------------------------------------------------------------
const log = (...a) => console.log(...a);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function parseArgs(argv) {
  const a = {};
  for (const x of argv) {
    const m = x.match(/^--([^=]+)(?:=(.*))?$/);
    if (m) a[m[1]] = m[2] === undefined ? true : m[2];
  }
  return a;
}

function loadEnvFile(file) {
  if (!fs.existsSync(file)) return;
  for (const line of fs.readFileSync(file, 'utf8').split(/\r?\n/)) {
    if (/^\s*#/.test(line)) continue;
    const m = line.match(/^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*?)\s*$/);
    if (!m) continue;
    let v = m[2];
    if ((v.startsWith('"') && v.endsWith('"')) || (v.startsWith("'") && v.endsWith("'"))) v = v.slice(1, -1);
    if (process.env[m[1]] === undefined) process.env[m[1]] = v;
  }
}

function readJsonSafe(file, fallback) {
  try { return JSON.parse(fs.readFileSync(file, 'utf8')); } catch (e) { return fallback; }
}

function writeJson(file, obj) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, JSON.stringify(obj, null, 2) + '\n');
}

function die(msg) {
  console.error('\nERROR: ' + msg + '\n');
  process.exit(1);
}

/** File name taken from a URL, exactly as Shopify's CDN names it. */
function safeName(url) {
  let n = '';
  try { n = decodeURIComponent(new URL(url, 'https://x.invalid').pathname.split('/').pop() || ''); }
  catch (e) { n = String(url).split('?')[0].split('/').pop() || ''; }
  n = n.replace(/[<>:"/\\|?*\u0000-\u001f]/g, '').replace(/\s+/g, '');
  return n || ('file_' + crypto.createHash('md5').update(String(url)).digest('hex').slice(0, 8));
}

const normName = (s) => { try { s = decodeURIComponent(s); } catch (e) { /* keep */ } return String(s).toLowerCase().replace(/\s+/g, ''); };

// ----------------------------------------------------------------------------
// global state (set in main)
// ----------------------------------------------------------------------------
const S = {
  shop: '',            // xxxx.myshopify.com
  publicHost: '',      // custom domain if any (for relative /cdn/shop/ urls)
  token: '',
  api: '2026-07',
  filesByName: new Map(),
  filesById: new Map()
};

// ----------------------------------------------------------------------------
// Admin GraphQL
// ----------------------------------------------------------------------------
const BASE = () => (process.env.SHOPIFY_BASE_URL || `https://${S.shop}`).replace(/\/$/, ''); // override is for local testing only

class FatalError extends Error { constructor(m) { super(m); this.fatal = true; } }

async function gql(query, variables) {
  const url = `${BASE()}/admin/api/${S.api}/graphql.json`;
  let lastErr;
  for (let attempt = 0; attempt < 7; attempt++) {
    let res;
    try {
      res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-Shopify-Access-Token': S.token },
        body: JSON.stringify({ query, variables: variables || {} })
      });
    } catch (e) { lastErr = e; await sleep(800 * 2 ** attempt); continue; }

    if (res.status === 401 || res.status === 403) {
      throw new FatalError(`Shopify rejected the access token (HTTP ${res.status}). Re-run to get a fresh one, and check the app is installed on ${S.shop}.`);
    }
    if (res.status === 404) throw new FatalError(`Store or API version not found (HTTP 404): https://${S.shop} / ${S.api}. Check SHOPIFY_STORE and SHOPIFY_API_VERSION.`);
    if (res.status === 429 || res.status >= 500) { await sleep(1000 * 2 ** attempt); continue; }

    const json = await res.json();
    if (json.errors && json.errors.length) {
      const errs = Array.isArray(json.errors) ? json.errors : [{ message: String(json.errors) }];
      if (errs.some((e) => e.extensions && e.extensions.code === 'THROTTLED')) { await sleep(1500 * (attempt + 1)); continue; }
      throw new Error(errs.map((e) => e.message).join(' | '));
    }
    const cost = json.extensions && json.extensions.cost && json.extensions.cost.throttleStatus;
    if (cost && cost.currentlyAvailable < 300) await sleep(Math.ceil((300 - cost.currentlyAvailable) / (cost.restoreRate || 50)) * 1000);
    return json.data;
  }
  throw lastErr || new Error('GraphQL request failed after retries');
}

async function paginate(query, pick, vars) {
  const out = [];
  let after = null;
  for (;;) {
    const data = await gql(query, Object.assign({}, vars, { after }));
    const conn = pick(data);
    out.push(...conn.nodes);
    if (!conn.pageInfo.hasNextPage) break;
    after = conn.pageInfo.endCursor;
  }
  return out;
}

async function pool(items, size, fn) {
  const results = new Array(items.length);
  let i = 0;
  await Promise.all(Array.from({ length: Math.min(size, items.length) }, async () => {
    while (i < items.length) { const idx = i++; results[idx] = await fn(items[idx], idx); }
  }));
  return results;
}

// ----------------------------------------------------------------------------
// download registry
// ----------------------------------------------------------------------------
const claimed = new Map(); // relative path (posix, from project root) -> source url

/** Reserve a local path for a remote file and return it (relative, forward slashes). */
function register(url, subdir, forcedName) {
  if (!url) return null;
  url = String(url).replace(/&amp;/g, '&');
  if (url.startsWith('//')) url = 'https:' + url;
  const base = forcedName ? safeName(forcedName) : safeName(url);
  let rel = `${subdir}/${base}`;
  const clean = url.split('?')[0];
  if (claimed.has(rel) && claimed.get(rel).split('?')[0] !== clean) {
    rel = `${subdir}/${crypto.createHash('md5').update(clean).digest('hex').slice(0, 6)}_${base}`;
  }
  claimed.set(rel, url);
  return rel;
}

async function downloadOne(url, dest, force) {
  if (!force && fs.existsSync(dest) && fs.statSync(dest).size > 0) return 'skipped';
  fs.mkdirSync(path.dirname(dest), { recursive: true });
  let lastErr;
  for (let i = 0; i < 4; i++) {
    try {
      const res = await fetch(url, { redirect: 'follow' });
      if (!res.ok) throw new Error('HTTP ' + res.status);
      const tmp = dest + '.part';
      await pipeline(Readable.fromWeb(res.body), fs.createWriteStream(tmp));
      fs.renameSync(tmp, dest);
      return 'ok';
    } catch (e) { lastErr = e; await sleep(500 * 2 ** i); }
  }
  throw lastErr;
}

async function runDownloads(force) {
  const items = [...claimed.entries()];
  const res = { total: items.length, downloaded: 0, skipped: 0, failed: [] };
  if (!items.length) return res;
  let done = 0;
  await pool(items, 6, async ([rel, url]) => {
    try {
      let r;
      try { r = await downloadOne(url, path.join(ROOT, rel), force); }
      catch (e) {
        const alt = altSources.get(rel);
        if (!alt || alt === url) throw e;
        r = await downloadOne(alt, path.join(ROOT, rel), force); // fall back to the rendition from the API
      }
      if (r === 'skipped') res.skipped++; else res.downloaded++;
    } catch (e) { res.failed.push({ file: rel, url, error: e.message }); }
    done++;
    if (process.stdout.isTTY) process.stdout.write(`\r  downloading ${done}/${items.length}   `);
  });
  if (process.stdout.isTTY) process.stdout.write('\n');
  return res;
}

// ----------------------------------------------------------------------------
// content helpers
// ----------------------------------------------------------------------------
const IMG_URL_RE = /(?:(?:https?:)?\/\/[^\s"'<>\/]+)?\/(?:cdn\/shop|s\/files)\/[^\s"'<>)\\]+?\.(?:png|jpe?g|gif|webp|svg|avif)(?:\?[^\s"'<>)\\]*)?/gi;

/** Download every Shopify-hosted image inside an HTML string and point it at the local copy. */
function localizeHtml(html, subdir) {
  if (!html) return '';
  return String(html).replace(IMG_URL_RE, (m) => {
    let url = m.replace(/&amp;/g, '&');
    if (url.startsWith('/') && !url.startsWith('//')) url = `https://${S.publicHost || S.shop}${url}`;
    return register(url, subdir || 'assets/images/content') || m;
  });
}

function bestVideoUrl(node) {
  if (!node) return null;
  const srcs = (node.sources || []).filter((s) => s && s.url);
  const mp4 = srcs.filter((s) => (s.format || '').toLowerCase() === 'mp4' || /mp4/.test(s.mimeType || ''))
    .sort((a, b) => (b.height || 0) - (a.height || 0));
  if (mp4.length) return mp4[0].url;
  if (node.originalSource && node.originalSource.url) return node.originalSource.url;
  return srcs[0] ? srcs[0].url : null;
}

function indexFiles(nodes) {
  for (const n of nodes) {
    let kind, url, name, extra = {};
    if (n.image && n.image.url) {
      kind = 'image'; url = n.image.url; name = safeName(url);
      extra = { width: n.image.width, height: n.image.height, alt: n.alt || n.image.altText || '' };
    } else if (n.__typename === 'Video') {
      kind = 'video'; url = bestVideoUrl(n); name = n.filename || (url && safeName(url));
      extra = { alt: n.alt || '' };
    } else if (n.url) {
      kind = 'file'; url = n.url; name = safeName(url);
    }
    if (!url || !name) continue;
    const entry = Object.assign({ id: n.id, kind, url, name }, extra);
    S.filesByName.set(normName(name), entry);
    if (n.id) S.filesById.set(n.id, entry);
  }
}

const SUBDIR_FOR_KIND = { image: 'assets/images/home', video: 'assets/videos', file: 'assets/files' };

// ---- videos: one local copy per Shopify video, named after its id (shared by home + products) ----
const altSources = new Map(); // rel path -> fallback url if the preferred one fails
const videoHash = (url) => { const m = String(url || '').match(/cdn\.shopify\.com\/videos\/.*?([0-9a-f]{32})/i) || String(url || '').match(/\/([0-9a-f]{32})[./]/i); return m ? m[1].toLowerCase() : null; };

/** Local path for a Shopify video. Prefers the same original file the theme itself serves. */
function registerVideo(url) {
  if (!url) return null;
  url = String(url).replace(/&amp;/g, '&');
  if (url.startsWith('//')) url = 'https:' + url;
  const h = videoHash(url);
  if (!h) return register(url, 'assets/videos');
  const rel = `assets/videos/${h}.mp4`;
  if (!claimed.has(rel)) claimed.set(rel, `https://cdn.shopify.com/videos/c/o/v/${h}.mp4`);
  altSources.set(rel, url);
  return rel;
}

function registerFileEntry(entry, subdirOverride) {
  if (entry.kind === 'video' && videoHash(entry.url)) return registerVideo(entry.url);
  const subdir = subdirOverride || SUBDIR_FOR_KIND[entry.kind] || 'assets/files';
  return register(entry.url, subdir, entry.name);
}

/** gid://shopify/MediaImage/1 (or a JSON list of them) -> local paths */
function resolveFileGids(value, subdir) {
  if (typeof value !== 'string' || value.indexOf('gid://shopify/') === -1) return [];
  let ids = [];
  try { const p = JSON.parse(value); ids = Array.isArray(p) ? p : [p]; } catch (e) { ids = [value]; }
  const out = [];
  for (const id of ids) {
    const e = typeof id === 'string' && S.filesById.get(id);
    if (e) out.push(registerFileEntry(e, e.kind === 'image' ? subdir : undefined));
  }
  return out;
}

function mapMetafields(nodes, subdir) {
  const out = {};
  for (const m of nodes || []) {
    const item = { type: m.type, value: m.value };
    if (/html|rich_text/.test(m.type) && typeof m.value === 'string') item.value = localizeHtml(m.value, 'assets/images/content');
    const files = resolveFileGids(m.value, subdir);
    if (files.length) item.files = files;
    out[`${m.namespace}.${m.key}`] = item;
  }
  return Object.keys(out).length ? out : undefined;
}

/** Strip the /* ... *\/ banner Shopify puts on theme JSON files, then parse. */
function parseThemeJson(text) {
  try { return JSON.parse(text.replace(/^\s*\/\*[\s\S]*?\*\//, '').trim()); } catch (e) { return null; }
}

const THEME_REF_RE = /^shopify:\/\/(shop_images|files\/(?:images|videos|files|[^/]+))\/(.+)$/;
const unresolvedRefs = new Set();

/** Walk theme JSON; swap shopify://shop_images/x.jpg for assets/images/home/x.jpg (and download it). */
function resolveThemeRefs(node) {
  if (typeof node === 'string') {
    // hosted videos are stored in theme settings as plain cdn.shopify.com/videos/... urls
    if (/^(?:https?:)?\/\/cdn\.shopify\.com\/videos\/.+\.mp4(?:\?.*)?$/i.test(node)) return registerVideo(node) || node;
    const m = node.match(THEME_REF_RE);
    if (m) {
      const entry = S.filesByName.get(normName(m[2]));
      if (entry) return registerFileEntry(entry);
      unresolvedRefs.add(node);
    }
    if (node.indexOf('cdn/shop') !== -1 || node.indexOf('<img') !== -1) return localizeHtml(node, 'assets/images/content');
    return node;
  }
  if (Array.isArray(node)) return node.map(resolveThemeRefs);
  if (node && typeof node === 'object') {
    const out = {};
    for (const k of Object.keys(node)) out[k] = resolveThemeRefs(node[k]);
    return out;
  }
  return node;
}

// ----------------------------------------------------------------------------
// queries
// ----------------------------------------------------------------------------
const Q = {
  shop: `{ shop { name description email contactEmail myshopifyDomain primaryDomain { host url } } }`,
  brand: `{ shop { brand { slogan shortDescription
      logo { image { url width height } } squareLogo { image { url width height } } coverImage { image { url width height } }
      colors { primary { background foreground } secondary { background foreground } } } } }`,

  files: `query($after:String){ files(first:100, after:$after){
      nodes { __typename id alt fileStatus
        ... on MediaImage { image { url width height altText } }
        ... on Video { filename originalSource { url } sources { url mimeType format height width } }
        ... on GenericFile { url mimeType }
      }
      pageInfo { hasNextPage endCursor } } }`,

  themes: `{ themes(first:20, roles:[MAIN]) { nodes { id name role } } }`,
  themeFiles: `query($id:ID!, $names:[String!]!, $after:String){ theme(id:$id){ files(filenames:$names, first:50, after:$after){
      nodes { filename size contentType
        body { __typename
          ... on OnlineStoreThemeFileBodyText { content }
          ... on OnlineStoreThemeFileBodyBase64 { contentBase64 }
          ... on OnlineStoreThemeFileBodyUrl { url } } }
      pageInfo { hasNextPage endCursor } } } }`,

  menus: `{ menus(first:30){ nodes { id handle title items { title url type resourceId tags
      items { title url type resourceId items { title url type resourceId } } } } } }`,

  collections: `query($after:String){ collections(first:25, after:$after, sortKey:ID){
      nodes { id handle title descriptionHtml sortOrder updatedAt
        image { url width height altText }
        seo { title description }
        ruleSet { appliedDisjunctively rules { column relation condition } }
        metafields(first:10){ nodes { namespace key type value } } }
      pageInfo { hasNextPage endCursor } } }`,
  collectionProducts: `query($id:ID!, $after:String){ collection(id:$id){ products(first:250, after:$after){
      nodes { handle } pageInfo { hasNextPage endCursor } } } }`,

  productList: `query($after:String, $query:String){ products(first:100, after:$after, query:$query, sortKey:ID){
      nodes { id handle } pageInfo { hasNextPage endCursor } } }`,
  product: `query($id:ID!){ product(id:$id){
      id handle title descriptionHtml status vendor productType tags createdAt updatedAt publishedAt onlineStoreUrl templateSuffix
      seo { title description }
      options { name values }
      variants(first:100){ nodes { title sku price availableForSale selectedOptions { name value } } }
      media(first:100){ nodes { __typename alt
        ... on MediaImage { image { url width height altText } }
        ... on Video { sources { url mimeType format width height } preview { image { url width height } } }
        ... on ExternalVideo { embedUrl host } } }
      collections(first:50){ nodes { handle } }
      metafields(first:50){ nodes { namespace key type value } } } }`,

  pages: `query($after:String){ pages(first:50, after:$after){
      nodes { id handle title body bodySummary isPublished publishedAt templateSuffix }
      pageInfo { hasNextPage endCursor } } }`,
  articles: `query($after:String){ articles(first:50, after:$after){
      nodes { id handle title body summary publishedAt isPublished tags author { name } blog { handle title }
        image { url width height altText } }
      pageInfo { hasNextPage endCursor } } }`,

  metaDefs: `{ metaobjectDefinitions(first:100){ nodes { type name fieldDefinitions { key name type { name } } } } }`,
  metaobjects: `query($type:String!, $after:String){ metaobjects(type:$type, first:50, after:$after){
      nodes { id handle type displayName updatedAt fields { key type value } }
      pageInfo { hasNextPage endCursor } } }`
};

// ----------------------------------------------------------------------------
// main
// ----------------------------------------------------------------------------
async function main() {
  loadEnvFile(path.join(__dirname, '.env'));
  loadEnvFile(path.join(ROOT, '.env'));
  const args = parseArgs(process.argv.slice(2));

  // ---- config
  let shop = (process.env.SHOPIFY_STORE || '').trim().replace(/^https?:\/\//, '').replace(/\/.*$/, '');
  if (!shop) die('SHOPIFY_STORE is missing. Put it in scripts/.env (e.g. SHOPIFY_STORE=your-store.myshopify.com).');
  if (shop.indexOf('.') === -1) shop += '.myshopify.com';
  S.shop = shop;
  S.api = process.env.SHOPIFY_API_VERSION || S.api;

  const enabled = new Set(args.only ? String(args.only).split(',').map((s) => s.trim()).filter(Boolean) : ALL_SECTIONS);
  if (enabled.has('theme')) enabled.add('files');
  for (const s of enabled) if (ALL_SECTIONS.indexOf(s) === -1) die(`Unknown section "${s}". Valid: ${ALL_SECTIONS.join(', ')}`);

  const includeDrafts = !!args['include-drafts'];
  const withPrices = !!args['with-prices'];
  const excludeCollections = new Set(String(args['exclude-collections'] || process.env.EXCLUDE_COLLECTIONS || 'frontpage').split(',').map((s) => s.trim()).filter(Boolean));
  const menuPref = args.menu || process.env.MENU_HANDLE || '';

  // ---- auth
  log(`Store: ${S.shop}   API: ${S.api}`);
  if (process.env.SHOPIFY_ACCESS_TOKEN) {
    S.token = process.env.SHOPIFY_ACCESS_TOKEN.trim();
    log('Using SHOPIFY_ACCESS_TOKEN from the environment.');
  } else {
    const id = process.env.SHOPIFY_CLIENT_ID, secret = process.env.SHOPIFY_CLIENT_SECRET;
    if (!id || !secret) die('Set SHOPIFY_CLIENT_ID and SHOPIFY_CLIENT_SECRET in scripts/.env (Dev Dashboard -> your app -> Settings).');
    const res = await fetch(`${BASE()}/admin/oauth/access_token`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded', Accept: 'application/json' },
      body: new URLSearchParams({ grant_type: 'client_credentials', client_id: id.trim(), client_secret: secret.trim() })
    });
    const text = await res.text();
    let json = null; try { json = JSON.parse(text); } catch (e) { /* not json */ }
    if (!res.ok || !json || !json.access_token) {
      die(`Could not get an access token (HTTP ${res.status}): ${text.slice(0, 300)}\n` +
        '  - Is a version of the app released and installed on this store?\n' +
        '  - Are the app and the store in the same Shopify organization?\n' +
        '  - Client ID / secret correct?');
    }
    S.token = json.access_token;
    if (json.scope) {
      const have = String(json.scope).split(',').map((s) => s.trim());
      const missing = REQUIRED_SCOPES.filter((s) => have.indexOf(s) === -1);
      log(`Granted scopes: ${have.join(', ')}`);
      if (missing.length) log(`  WARNING: missing scopes -> ${missing.join(', ')} (related sections will fail; add them in the app, release a new version, and update the install).`);
    }
  }

  const report = { startedAt: new Date().toISOString(), store: S.shop, sections: {}, warnings: [] };
  const warn = (m) => { report.warnings.push(m); log('  ! ' + m); };

  async function section(name, fn) {
    if (!enabled.has(name)) return;
    log(`\n== ${name} ==`);
    const t = Date.now();
    try { report.sections[name] = Object.assign({ ok: true }, (await fn()) || {}, { seconds: +((Date.now() - t) / 1000).toFixed(1) }); }
    catch (e) {
      if (e.fatal) throw e;
      report.sections[name] = { ok: false, error: e.message };
      warn(`${name} failed: ${e.message}`);
    }
  }

  const existingProducts = (readJsonSafe(path.join(DATA_DIR, 'products.json'), {}).products) || [];
  const existingCollections = (readJsonSafe(path.join(DATA_DIR, 'collections.json'), {}).collections) || [];
  const existingProductByHandle = new Map(existingProducts.map((p) => [p.handle, p]));
  const existingCollectionByHandle = new Map(existingCollections.map((c) => [c.handle, c]));

  const siteExport = { exportedAt: report.startedAt, shop: {}, social: {}, logo: null };
  let menus = null;
  let themeOk = false;
  let exportedHandles = null;
  const backups = [];

  // ---- shop ----------------------------------------------------------------
  await section('shop', async () => {
    const d = await gql(Q.shop);
    siteExport.shop = d.shop;
    if (d.shop.primaryDomain && d.shop.primaryDomain.host) S.publicHost = d.shop.primaryDomain.host;
    log(`  ${d.shop.name}  (${S.publicHost || S.shop})`);
    try {
      const b = (await gql(Q.brand)).shop.brand;
      if (b) {
        siteExport.shop.brand = {
          slogan: b.slogan, shortDescription: b.shortDescription, colors: b.colors,
          logo: b.logo && b.logo.image ? register(b.logo.image.url, 'assets/images/home') : null,
          squareLogo: b.squareLogo && b.squareLogo.image ? register(b.squareLogo.image.url, 'assets/images/home') : null,
          coverImage: b.coverImage && b.coverImage.image ? register(b.coverImage.image.url, 'assets/images/home') : null
        };
        if (siteExport.shop.brand.logo) siteExport.logo = siteExport.shop.brand.logo;
      }
    } catch (e) { log('  (shop brand info not available in this API version - skipped)'); }
    writeJson(path.join(EXPORT_DIR, 'shop.json'), siteExport.shop);
  });
  if (!S.publicHost) {
    // still useful for relative /cdn/shop/ urls when the shop section is skipped
    S.publicHost = S.shop;
  }

  // ---- files library -------------------------------------------------------
  await section('files', async () => {
    const nodes = await paginate(Q.files, (d) => d.files, {});
    indexFiles(nodes);
    const list = [...S.filesById.values()].map((f) => ({ id: f.id, kind: f.kind, name: f.name, url: f.url, width: f.width, height: f.height, alt: f.alt }));
    writeJson(path.join(EXPORT_DIR, 'files.json'), list);
    const count = { image: 0, video: 0, file: 0 };
    list.forEach((f) => { count[f.kind]++; });
    log(`  ${list.length} files (${count.image} images, ${count.video} videos, ${count.file} other)`);
    if (args['all-files']) for (const f of S.filesById.values()) register(f.url, 'export/files', f.name);
    return { count };
  });

  // ---- theme ---------------------------------------------------------------
  await section('theme', async () => {
    const themes = (await gql(Q.themes)).themes.nodes;
    if (!themes.length) throw new Error('No published (MAIN) theme found.');
    const theme = themes[0];
    log(`  theme: ${theme.name}`);
    const patterns = ['assets/*', 'config/*', 'layout/*', 'locales/*', 'sections/*', 'snippets/*', 'templates/*', 'templates/*/*'];
    const files = new Map();
    for (const p of patterns) {
      const nodes = await paginate(Q.themeFiles, (d) => d.theme.files, { id: theme.id, names: [p] });
      nodes.forEach((n) => files.set(n.filename, n));
    }
    log(`  ${files.size} theme files`);

    const themeDir = path.join(EXPORT_DIR, 'theme');
    const texts = {};
    let written = 0;
    for (const f of files.values()) {
      const dest = path.join(themeDir, f.filename);
      if (path.relative(themeDir, dest).startsWith('..')) continue;
      fs.mkdirSync(path.dirname(dest), { recursive: true });
      const b = f.body || {};
      try {
        if (b.__typename === 'OnlineStoreThemeFileBodyText') { fs.writeFileSync(dest, b.content); texts[f.filename] = b.content; written++; }
        else if (b.__typename === 'OnlineStoreThemeFileBodyBase64') { fs.writeFileSync(dest, Buffer.from(b.contentBase64, 'base64')); written++; }
        else if (b.__typename === 'OnlineStoreThemeFileBodyUrl') { await downloadOne(b.url, dest, !!args.force); written++; }
      } catch (e) { warn(`theme file ${f.filename}: ${e.message}`); }
    }

    // Themes ship dozens of demo templates/sections that are NOT on the live site. Only the parts below are
    // resolved (and their images/videos downloaded); everything else is kept as-is, untouched and not downloaded.
    const liveTemplates = new Set(String(args['theme-templates'] || process.env.THEME_TEMPLATES || 'index,collection,product,product.workshop,page,page.contact,list-collections,404').split(',').map((s) => s.trim()));
    const content = { exportedAt: report.startedAt, theme: { id: theme.id, name: theme.name }, liveTemplates: [...liveTemplates], templates: {}, sectionGroups: {}, settings: null };
    for (const [name, text] of Object.entries(texts)) {
      let m;
      if ((m = name.match(/^templates\/(.+)\.json$/))) {
        const j = parseThemeJson(text); if (j) content.templates[m[1]] = liveTemplates.has(m[1]) ? resolveThemeRefs(j) : j;
      } else if ((m = name.match(/^sections\/(.+)\.json$/))) {
        const j = parseThemeJson(text); if (j) content.sectionGroups[m[1]] = resolveThemeRefs(j);   // header + footer groups are live
      } else if (name === 'config/settings_data.json') {
        const j = parseThemeJson(text);
        if (j) {
          let cur = j.current;
          if (typeof cur === 'string' && j.presets) cur = j.presets[cur];
          cur = cur || j;
          // global settings (logo, colors, favicon...) + only the one hero slideshow the theme has selected
          const sections = cur.sections || {};
          const globals = Object.assign({}, cur); delete globals.sections;
          const out = resolveThemeRefs(globals);
          out.sections = {};
          for (const k of Object.keys(sections)) out.sections[k] = (k === cur.slideshow) ? resolveThemeRefs(sections[k]) : sections[k];
          content.settings = out;
        }
      }
    }
    writeJson(path.join(DATA_DIR, 'theme-content.json'), content);

    // social links + logo hints from theme settings
    const settings = content.settings || {};
    let themeLogoSet = false;
    for (const [k, v] of Object.entries(settings)) {
      if (typeof v !== 'string' || !v) continue;
      if (/^https?:\/\//.test(v) && /social|facebook|instagram|pinterest|youtube|twitter|linkedin|whatsapp|tiktok/i.test(k)) siteExport.social[k] = v;
      // the logo the live theme really uses wins over the shop "brand" logo
      if (/^logo/i.test(k) && /^assets\//.test(v) && !themeLogoSet) { siteExport.logo = v; themeLogoSet = true; }
    }
    themeOk = true;
    return { files: files.size, templates: Object.keys(content.templates), unresolvedRefs: unresolvedRefs.size };
  });

  // when the theme could not be read, fall back to downloading every image/video in the Files library
  if (enabled.has('files') && !themeOk) {
    if (enabled.has('theme')) warn('Theme could not be read, so downloading every Files-library image/video into assets/ instead.');
    for (const f of S.filesById.values()) if (f.kind !== 'file') registerFileEntry(f);
  }

  // ---- menus ---------------------------------------------------------------
  await section('menus', async () => {
    menus = (await gql(Q.menus)).menus.nodes;
    writeJson(path.join(EXPORT_DIR, 'menus.json'), menus);
    log('  menus: ' + menus.map((m) => m.handle).join(', '));
    return { menus: menus.map((m) => m.handle) };
  });

  // ---- products ------------------------------------------------------------
  await section('products', async () => {
    const list = await paginate(Q.productList, (d) => d.products, { query: includeDrafts ? null : 'status:active' });
    log(`  ${list.length} products`);
    const full = await pool(list, 3, async (p) => (await gql(Q.product, { id: p.id })).product);

    const out = [];
    for (const p of full) {
      if (!p) continue;
      // `media` keeps the exact gallery order from Shopify (images and videos mixed);
      // `images` / `videos` are the same items split by type for convenience.
      const images = [], videos = [], externalVideos = [], media = [];
      for (const m of p.media.nodes) {
        if (m.__typename === 'MediaImage' && m.image) {
          const it = { src: register(m.image.url, 'assets/images/products'), width: m.image.width, height: m.image.height, alt: m.alt || m.image.altText || p.title };
          images.push(it);
          media.push(Object.assign({ type: 'image' }, it));
        } else if (m.__typename === 'Video') {
          const srcUrl = bestVideoUrl(m);
          const pv = m.preview && m.preview.image;
          if (srcUrl) {
            const it = {
              src: registerVideo(srcUrl),
              poster: pv ? register(pv.url, 'assets/images/products') : null,
              width: pv ? pv.width : undefined,   // poster size = video aspect ratio
              height: pv ? pv.height : undefined,
              alt: m.alt || p.title
            };
            videos.push(it);
            media.push(Object.assign({ type: 'video' }, it));
          }
        } else if (m.__typename === 'ExternalVideo') {
          externalVideos.push({ embedUrl: m.embedUrl, host: m.host });
          media.push({ type: 'external_video', embedUrl: m.embedUrl, host: m.host });
        }
      }
      const prev = existingProductByHandle.get(p.handle);
      const item = {
        handle: p.handle,
        title: p.title,
        description: localizeHtml(p.descriptionHtml, 'assets/images/content'),
        collections: p.collections.nodes.map((c) => c.handle).filter((h) => !excludeCollections.has(h)),
        images,
        media,
        whatsappMessage: prev && prev.whatsappMessage ? prev.whatsappMessage : null,
        hidden: false,
        _published: !!p.onlineStoreUrl,
        _active: p.status === 'ACTIVE',
        vendor: p.vendor || undefined,
        productType: p.productType || undefined,
        tags: p.tags && p.tags.length ? p.tags : undefined,
        options: p.options.filter((o) => !(o.name === 'Title' && o.values.length === 1 && o.values[0] === 'Default Title')),
        variants: p.variants.nodes.map((v) => {
          const o = {};
          v.selectedOptions.forEach((s) => { o[s.name] = s.value; });
          const vv = { title: v.title, sku: v.sku || undefined, available: v.availableForSale, options: o };
          if (withPrices) vv.price = v.price;
          return vv;
        }),
        videos: videos.length ? videos : undefined,
        externalVideos: externalVideos.length ? externalVideos : undefined,
        metafields: mapMetafields(p.metafields.nodes, 'assets/images/products'),
        seo: p.seo && (p.seo.title || p.seo.description) ? p.seo : undefined,
        status: p.status,
        publishedAt: p.publishedAt,
        updatedAt: p.updatedAt
      };
      if (!item.options.length) delete item.options;
      out.push(item);
    }

    // hidden = not live on the Online Store (draft / unpublished) or hidden by hand in the old file
    const anyPublished = out.some((p) => p._active && p._published);
    if (!anyPublished) warn('No product reports an Online Store URL - ignoring publication state (only status is used for "hidden").');
    for (const p of out) {
      const prev = existingProductByHandle.get(p.handle);
      p.hidden = !p._active || (anyPublished && !p._published) || !!(prev && prev.hidden === true);
      delete p._published; delete p._active;
    }
    exportedHandles = new Set(out.map((p) => p.handle));
    backupFile('products.json');
    writeJson(path.join(DATA_DIR, 'products.json'), { products: out });
    const noImg = out.filter((p) => !p.images.length).map((p) => p.handle);
    if (noImg.length) warn(`Products without images: ${noImg.join(', ')}`);
    log(`  wrote data/products.json (${out.length}, ${out.filter((p) => p.hidden).length} hidden)`);
    return { count: out.length, hidden: out.filter((p) => p.hidden).length, withoutImages: noImg };
  });

  // ---- collections ---------------------------------------------------------
  await section('collections', async () => {
    const nodes = (await paginate(Q.collections, (d) => d.collections, {})).filter((c) => !excludeCollections.has(c.handle));
    log(`  ${nodes.length} collections`);
    if (!exportedHandles) exportedHandles = new Set(existingProducts.map((p) => p.handle));
    const filter = exportedHandles.size ? (h) => exportedHandles.has(h) : () => true;

    // which collections are in the navigation menu (and in which order)
    let menuOrder = [];
    if (menus && menus.length) {
      // the nav drawer is the menu that lists the most real collections (not "all"); --menu=<handle> overrides
      const collectionLinks = (m) => (m.items || []).filter((it) => /\/collections\/(?!all(?:[/?#]|$))[^/?#]+/.test(it.url || '')).length;
      const pick = (menuPref && menus.find((m) => m.handle === menuPref)) ||
        menus.slice().sort((a, b) => collectionLinks(b) - collectionLinks(a))[0];
      log(`  menu used for "inMenu": ${pick.handle} (${collectionLinks(pick)} collection links)`);
      (pick.items || []).forEach((it) => {
        const m = (it.url || '').match(/\/collections\/([^/?#]+)/);
        if (m && menuOrder.indexOf(m[1]) === -1) menuOrder.push(m[1]);
      });
      if (!menuOrder.length) warn('The chosen menu has no collection links - keeping the previous "inMenu" values.');
    }

    const out = await pool(nodes, 3, async (c) => {
      const handles = [];
      let after = null;
      for (;;) {
        const d = await gql(Q.collectionProducts, { id: c.id, after });
        const conn = d.collection.products;
        conn.nodes.forEach((n) => handles.push(n.handle));
        if (!conn.pageInfo.hasNextPage) break;
        after = conn.pageInfo.endCursor;
      }
      const prev = existingCollectionByHandle.get(c.handle);
      const item = {
        handle: c.handle,
        title: c.title,
        description: localizeHtml(c.descriptionHtml, 'assets/images/content'),
        image: c.image ? register(c.image.url, 'assets/images/collections') : null,
        inMenu: menuOrder.length ? menuOrder.indexOf(c.handle) !== -1 : !!(prev && prev.inMenu),
        products: handles.filter(filter),
        sortOrder: c.sortOrder,
        smart: c.ruleSet ? { appliedDisjunctively: c.ruleSet.appliedDisjunctively, rules: c.ruleSet.rules } : undefined,
        metafields: mapMetafields(c.metafields.nodes, 'assets/images/collections'),
        seo: c.seo && (c.seo.title || c.seo.description) ? c.seo : undefined,
        updatedAt: c.updatedAt
      };
      if (c.image) item.imageInfo = { width: c.image.width, height: c.image.height, alt: c.image.altText || c.title };
      return item;
    });

    // menu collections first (in menu order), then the rest in store order
    out.sort((a, b) => {
      const ia = menuOrder.indexOf(a.handle), ib = menuOrder.indexOf(b.handle);
      if (ia === -1 && ib === -1) return 0;
      if (ia === -1) return 1;
      if (ib === -1) return -1;
      return ia - ib;
    });
    backupFile('collections.json');
    writeJson(path.join(DATA_DIR, 'collections.json'), { collections: out });
    log(`  wrote data/collections.json (${out.length}, ${out.filter((c) => c.inMenu).length} in menu)`);
    return { count: out.length, inMenu: out.filter((c) => c.inMenu).map((c) => c.handle) };
  });

  // ---- pages ---------------------------------------------------------------
  await section('pages', async () => {
    const nodes = await paginate(Q.pages, (d) => d.pages, {});
    const pages = nodes.map((p) => ({
      handle: p.handle, title: p.title, summary: p.bodySummary,
      body: localizeHtml(p.body, 'assets/images/content'),
      published: p.isPublished, publishedAt: p.publishedAt, template: p.templateSuffix || undefined
    }));
    writeJson(path.join(DATA_DIR, 'pages.json'), { pages });
    log(`  ${pages.length} pages`);
    return { count: pages.length };
  });

  // ---- blogs ---------------------------------------------------------------
  await section('blogs', async () => {
    const nodes = await paginate(Q.articles, (d) => d.articles, {});
    const articles = nodes.map((a) => ({
      handle: a.handle, blog: a.blog ? a.blog.handle : null, blogTitle: a.blog ? a.blog.title : null,
      title: a.title, summary: a.summary || '',
      body: localizeHtml(a.body, 'assets/images/blog'),
      image: a.image ? { src: register(a.image.url, 'assets/images/blog'), width: a.image.width, height: a.image.height, alt: a.image.altText || a.title } : null,
      author: a.author ? a.author.name : null, tags: a.tags, published: a.isPublished, publishedAt: a.publishedAt
    }));
    writeJson(path.join(DATA_DIR, 'blogs.json'), { articles });
    log(`  ${articles.length} articles`);
    return { count: articles.length };
  });

  // ---- metaobjects ---------------------------------------------------------
  await section('metaobjects', async () => {
    const defs = (await gql(Q.metaDefs)).metaobjectDefinitions.nodes;
    const entries = {};
    for (const d of defs) {
      const nodes = await paginate(Q.metaobjects, (x) => x.metaobjects, { type: d.type });
      const sub = /testimonial|review/i.test(d.type) ? 'assets/images/testimonials' : 'assets/images/metaobjects';
      entries[d.type] = nodes.map((n) => {
        const fields = {};
        n.fields.forEach((f) => {
          const item = { type: f.type, value: f.value };
          if (/rich_text|multi_line|html/.test(f.type) && typeof f.value === 'string' && /<img/.test(f.value)) item.value = localizeHtml(f.value, 'assets/images/content');
          const files = resolveFileGids(f.value, sub);
          if (files.length) item.files = files;
          fields[f.key] = item;
        });
        return { handle: n.handle, displayName: n.displayName, fields };
      });
      log(`  ${d.type}: ${entries[d.type].length}`);
    }
    writeJson(path.join(DATA_DIR, 'metaobjects.json'), { definitions: defs, entries });
    return { types: Object.keys(entries) };
  });

  // ---- site.export.json ----------------------------------------------------
  if (enabled.has('shop') || enabled.has('theme')) writeJson(path.join(DATA_DIR, 'site.export.json'), siteExport);

  // ---- downloads -----------------------------------------------------------
  if (args['skip-images']) {
    log(`\nSkipping downloads (--skip-images). ${claimed.size} files were queued.`);
    report.downloads = { skipped: true, queued: claimed.size };
  } else {
    log(`\n== downloads (${claimed.size} files) ==`);
    report.downloads = await runDownloads(!!args.force);
    log(`  downloaded ${report.downloads.downloaded}, already present ${report.downloads.skipped}, failed ${report.downloads.failed.length}`);
    report.downloads.failed.forEach((f) => log(`  ! ${f.file}: ${f.error}`));
  }
  if (unresolvedRefs.size) {
    report.unresolvedThemeRefs = [...unresolvedRefs];
    log(`\n  ${unresolvedRefs.size} theme file reference(s) were not found in the Files library (see export/export-report.json).`);
  }

  report.finishedAt = new Date().toISOString();
  report.backups = backups;
  writeJson(path.join(EXPORT_DIR, 'export-report.json'), report);

  log('\nDone.');
  log('  Preview:  python -m http.server 8080   then open http://localhost:8080');
  log('  Review:   export/export-report.json   (warnings, failed downloads)');
  log('  data/site.json was not touched. Home-page copy, testimonials and FAQ from the theme are in data/theme-content.json.');

  // helper (hoisted): copy old data file aside before overwriting
  function backupFile(name) {
    const src = path.join(DATA_DIR, name);
    if (!fs.existsSync(src)) return;
    const dir = path.join(DATA_DIR, 'backup', report.startedAt.replace(/[:.]/g, '-'));
    fs.mkdirSync(dir, { recursive: true });
    fs.copyFileSync(src, path.join(dir, name));
    backups.push(path.relative(ROOT, path.join(dir, name)).replace(/\\/g, '/'));
  }
}

if (require.main === module) {
  main().catch((e) => {
    console.error('\nExport stopped: ' + (e && e.message ? e.message : e));
    process.exit(1);
  });
} else {
  module.exports = { safeName, normName, localizeHtml, register, registerVideo, videoHash, claimed, altSources, parseThemeJson, resolveThemeRefs, indexFiles, resolveFileGids, bestVideoUrl, S, unresolvedRefs };
}

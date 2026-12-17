/**
 * Builds a clean deployable site/ folder:
 * - excludes madadkhan drafts, deploy scripts, and repo junk
 * - minifies script.js and styles.css for production
 * - injects deferred GA4 on every HTML page (Consent Mode defaults stay in ads-consent.js)
 * - rewrites sitemap.xml and checks canonicals, JSON-LD, links, and the analytics snippet
 */
const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');
const { apply: applyStaticSeo, wordCount, TOOL_FILES } = require('./apply-static-seo');

const OUT = 'site';
const GA_ID = 'G-6480BRFSHY';
const SITE_ORIGIN = 'https://onlinestampdoc.com';

const CONTENT_PAGES = new Set([
    'company-stamp-maker.html',
    'approved-paid-stamp.html',
    'invoice-stamp-maker.html',
    'notary-official-seal-maker.html',
    'confidential-draft-stamp.html'
]);

const LANDING_PAGES = [
    'company-stamp-maker.html',
    'approved-paid-stamp.html',
    'invoice-stamp-maker.html',
    'notary-official-seal-maker.html',
    'confidential-draft-stamp.html',
    'guide-how-to-stamp-pdf.html'
];

/** Pages whose public content or internal links changed in this build. */
const TOUCHED_PAGES = new Set([
    ...LANDING_PAGES,
    'index.html',
    'tools.html',
    'about.html',
    'privacy.html',
    'contact.html',
    'terms.html',
    'guide-business-stamps.html',
    'guide-security.html',
    'date-stamp.html',
    'watermark-pdf.html',
    'watermark-image.html',
    'sign-pdf.html',
    'add-text-pdf.html',
    '404.html'
]);

const STATIC_FILES = [
    'index.html',
    '404.html',
    'about.html',
    'contact.html',
    'privacy.html',
    'terms.html',
    'guide-business-stamps.html',
    'guide-security.html',
    'guide-how-to-stamp-pdf.html',
    'company-stamp-maker.html',
    'approved-paid-stamp.html',
    'invoice-stamp-maker.html',
    'notary-official-seal-maker.html',
    'confidential-draft-stamp.html',
    'tools.html',
    'watermark-pdf.html',
    'sign-pdf.html',
    'date-stamp.html',
    'merge-pdf.html',
    'pdf-to-jpg.html',
    'image-to-pdf.html',
    'rotate-pdf.html',
    'page-numbers-pdf.html',
    'split-pdf.html',
    'compress-pdf.html',
    'delete-pdf-pages.html',
    'organize-pdf.html',
    'extract-pdf-text.html',
    'crop-pdf.html',
    'header-footer-pdf.html',
    'pdf-to-png.html',
    'grayscale-pdf.html',
    'reverse-pdf.html',
    'text-to-pdf.html',
    'add-blank-pages.html',
    'resize-pdf.html',
    'pdf-to-zip.html',
    'remove-pdf-metadata.html',
    'nup-pdf.html',
    'flip-pdf.html',
    'compress-image.html',
    'resize-image.html',
    'png-to-jpg.html',
    'jpg-to-png.html',
    'webp-to-pdf.html',
    'heic-to-jpg.html',
    'heic-to-pdf.html',
    'extract-pdf-images.html',
    'webp-to-jpg.html',
    'image-to-webp.html',
    'crop-image.html',
    'rotate-image.html',
    'flip-image.html',
    'scan-to-pdf.html',
    'split-pdf-pages.html',
    'redact-pdf.html',
    'add-text-pdf.html',
    'fill-pdf.html',
    'compress-image-kb.html',
    'watermark-image.html',
    'avif-to-jpg.html',
    'jpg-to-pdf.html',
    'png-to-pdf.html',
    'passport-photo.html',
    'tools.css',
    'tools-common.js',
    'tools-search.js',
    'tool-guides.js',
    'watermark-pdf.js',
    'sign-pdf.js',
    'date-stamp.js',
    'merge-pdf.js',
    'pdf-to-jpg.js',
    'image-to-pdf.js',
    'rotate-pdf.js',
    'page-numbers-pdf.js',
    'split-pdf.js',
    'compress-pdf.js',
    'delete-pdf-pages.js',
    'organize-pdf.js',
    'extract-pdf-text.js',
    'crop-pdf.js',
    'header-footer-pdf.js',
    'pdf-to-png.js',
    'grayscale-pdf.js',
    'reverse-pdf.js',
    'text-to-pdf.js',
    'add-blank-pages.js',
    'resize-pdf.js',
    'pdf-to-zip.js',
    'remove-pdf-metadata.js',
    'nup-pdf.js',
    'flip-pdf.js',
    'compress-image.js',
    'resize-image.js',
    'png-to-jpg.js',
    'jpg-to-png.js',
    'webp-to-pdf.js',
    'heic-to-jpg.js',
    'heic-to-pdf.js',
    'extract-pdf-images.js',
    'webp-to-jpg.js',
    'image-to-webp.js',
    'crop-image.js',
    'rotate-image.js',
    'flip-image.js',
    'scan-to-pdf.js',
    'split-pdf-pages.js',
    'redact-pdf.js',
    'add-text-pdf.js',
    'fill-pdf.js',
    'compress-image-kb.js',
    'watermark-image.js',
    'avif-to-jpg.js',
    'jpg-to-pdf.js',
    'png-to-pdf.js',
    'passport-photo.js',
    'favicon.svg',
    'og-stamp.png',
    'robots.txt',
    'sitemap.xml',
    'ads.txt',
    'ads-consent.js',
    'og-image.png',
    'CNAME'
];

const FORBIDDEN_OUTPUT = /(madadkhan|README\.md|build-site\.js|deploy-gitless\.js|apply-static-seo\.js|tool-page-copy\.js|package\.json|package-lock\.json|^_headers$|^_redirects$|^_config\.yml$|\.md$)/i;

function ensureExists(file) {
    if (!fs.existsSync(file)) {
        throw new Error(`Missing required file: ${file}`);
    }
}

function readPreviousLastmod() {
    const map = {};
    if (!fs.existsSync('sitemap.xml')) return map;
    const xml = fs.readFileSync('sitemap.xml', 'utf8');
    const re = /<loc>([^<]+)<\/loc>\s*<lastmod>([^<]+)<\/lastmod>/g;
    let match;
    while ((match = re.exec(xml))) {
        let name = match[1].replace(SITE_ORIGIN, '').replace(/^\//, '');
        if (!name) name = 'index.html';
        map[name] = match[2];
    }
    return map;
}

function writeSitemap() {
    const today = new Date().toISOString().slice(0, 10);
    const previous = readPreviousLastmod();
    const htmlPages = STATIC_FILES.filter((f) => f.endsWith('.html') && f !== '404.html');
    const rank = (file) => {
        if (file === 'index.html') return 0;
        if (file === 'tools.html') return 1;
        if (file.startsWith('guide-') || CONTENT_PAGES.has(file)) return 3;
        if (file === 'about.html' || file === 'contact.html') return 4;
        if (file === 'privacy.html' || file === 'terms.html') return 5;
        return 2;
    };
    htmlPages.sort((a, b) => rank(a) - rank(b) || a.localeCompare(b));

    const urls = htmlPages.map((file) => {
        let loc = SITE_ORIGIN + '/' + file;
        let changefreq = 'weekly';
        let priority = '0.95';
        if (file === 'index.html') {
            loc = SITE_ORIGIN + '/';
            changefreq = 'daily';
            priority = '1.0';
        } else if (file.startsWith('guide-') || CONTENT_PAGES.has(file)) {
            priority = '0.9';
        } else if (file === 'about.html' || file === 'contact.html') {
            changefreq = 'monthly';
            priority = '0.8';
        } else if (file === 'privacy.html' || file === 'terms.html') {
            changefreq = 'yearly';
            priority = '0.5';
        }
        const lastmod = (TOUCHED_PAGES.has(file) || !previous[file]) ? today : previous[file];
        return [
            '    <url>',
            `        <loc>${loc}</loc>`,
            `        <lastmod>${lastmod}</lastmod>`,
            `        <changefreq>${changefreq}</changefreq>`,
            `        <priority>${priority}</priority>`,
            '    </url>'
        ].join('\n');
    });

    const xml = '<?xml version="1.0" encoding="UTF-8"?>\n'
        + '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'
        + urls.join('\n') + '\n'
        + '</urlset>\n';
    fs.writeFileSync('sitemap.xml', xml);
    console.log(`Wrote sitemap.xml (${htmlPages.length} URLs)`);
}

function gaSnippet() {
    return [
        '<script>',
        '/* GA4 loads after window "load" and an idle callback so it does not compete with first paint or LCP.',
        '   Consent Mode defaults are set in ads-consent.js before this runs. Storage stays denied until Accept. */',
        '(function () {',
        '    if (window.__osdGa4) return;',
        `    var id = '${GA_ID}';`,
        '    window.__osdGa4 = id;',
        '    window.dataLayer = window.dataLayer || [];',
        '    window.gtag = window.gtag || function () { window.dataLayer.push(arguments); };',
        '    if (!window.__osdConsentDefault) {',
        "        window.gtag('consent', 'default', {",
        "            ad_storage: 'denied',",
        "            ad_user_data: 'denied',",
        "            ad_personalization: 'denied',",
        "            analytics_storage: 'denied',",
        '            wait_for_update: 500',
        '        });',
        '        window.__osdConsentDefault = true;',
        '    }',
        "    window.gtag('set', 'ads_data_redaction', true);",
        '    function load() {',
        "        if (document.querySelector('script[data-osd-ga4]')) return;",
        '        var s = document.createElement("script");',
        '        s.async = true;',
        "        s.src = 'https://www.googletagmanager.com/gtag/js?id=' + encodeURIComponent(id);",
        "        s.setAttribute('data-osd-ga4', id);",
        '        document.head.appendChild(s);',
        "        window.gtag('js', new Date());",
        "        window.gtag('config', id, { anonymize_ip: true });",
        '    }',
        '    function schedule() {',
        '        if (window.requestIdleCallback) window.requestIdleCallback(load, { timeout: 2500 });',
        '        else setTimeout(load, 1);',
        '    }',
        "    if (document.readyState === 'complete') schedule();",
        "    else window.addEventListener('load', schedule, { once: true });",
        '})();',
        '</script>'
    ].join('\n');
}

function injectGa4(html, file) {
    if (html.includes('__osdGa4')) {
        throw new Error(`${file} already contains a GA4 snippet`);
    }
    const snippet = '\n' + gaSnippet() + '\n';
    const bodyAt = html.lastIndexOf('</body>');
    if (bodyAt === -1) throw new Error(`${file} has no </body>`);
    return html.slice(0, bodyAt) + snippet + html.slice(bodyAt);
}

function localAsset(url) {
    if (!url) return null;
    const raw = url.trim();
    if (!raw || raw.startsWith('#') || raw.startsWith('mailto:') || raw.startsWith('tel:') || raw.startsWith('javascript:') || raw.startsWith('data:')) {
        return null;
    }
    let pathPart = raw;
    if (pathPart.startsWith(SITE_ORIGIN)) pathPart = pathPart.slice(SITE_ORIGIN.length);
    else if (/^[a-z][a-z0-9+.-]*:/i.test(pathPart)) return null;
    pathPart = pathPart.split('#')[0].split('?')[0];
    if (pathPart === '' || pathPart === '/') return 'index.html';
    if (pathPart.startsWith('/')) pathPart = pathPart.slice(1);
    if (!pathPart || pathPart.endsWith('/')) return pathPart ? pathPart + 'index.html' : 'index.html';
    return pathPart;
}

function jsonLdTypes(value, into) {
    if (!value || typeof value !== 'object') return;
    if (Array.isArray(value)) {
        value.forEach((item) => jsonLdTypes(item, into));
        return;
    }
    if (value['@graph']) jsonLdTypes(value['@graph'], into);
    const type = value['@type'];
    if (typeof type === 'string') into.push(type);
    else if (Array.isArray(type)) type.forEach((item) => { if (typeof item === 'string') into.push(item); });
}

function visibleWordCount(html) {
    const mainMatch = html.match(/<main[\s\S]*<\/main>/i);
    const chunk = mainMatch ? mainMatch[0] : html;
    const text = chunk
        .replace(/<script[\s\S]*?<\/script>/gi, ' ')
        .replace(/<style[\s\S]*?<\/style>/gi, ' ')
        .replace(/<[^>]+>/g, ' ')
        .replace(/&[a-z#0-9]+;/gi, ' ');
    return text.split(/\s+/).filter(Boolean).length;
}

function verifyBuiltSite() {
    const problems = [];
    const builtFiles = new Set(fs.readdirSync(OUT));
    const today = new Date().toISOString().slice(0, 10);
    const sitemap = fs.readFileSync(path.join(OUT, 'sitemap.xml'), 'utf8');

    for (const file of STATIC_FILES.filter((name) => name.endsWith('.html'))) {
        const html = fs.readFileSync(path.join(OUT, file), 'utf8');
        const gaCount = html.split(GA_ID).length - 1;
        const loaderCount = html.split('window.__osdGa4 = id').length - 1;
        if (loaderCount !== 1) problems.push(`${file}: expected one GA4 loader, found ${loaderCount}`);
        if (gaCount < 1) problems.push(`${file}: missing ${GA_ID}`);
        if (!html.includes('requestIdleCallback') || !html.includes("addEventListener('load'")) {
            problems.push(`${file}: GA4 loader is not deferred until load + idle`);
        }
        if (/<script[^>]*src=["'][^"']*googletagmanager\.com/i.test(html)) {
            problems.push(`${file}: gtag.js is a static script tag and can contend with LCP`);
        }
        if ((html.split('__osdGa4').length - 1) < 1) problems.push(`${file}: missing GA4 guard`);

        const canons = [...html.matchAll(/<link\s+rel="canonical"\s+href="([^"]+)"/g)];
        if (canons.length !== 1) problems.push(`${file}: expected 1 canonical, found ${canons.length}`);
        else {
            const expected = file === 'index.html' || file === '404.html'
                ? SITE_ORIGIN + '/'
                : SITE_ORIGIN + '/' + file;
            if (canons[0][1] !== expected) problems.push(`${file}: canonical is ${canons[0][1]}`);
        }

        if (!/<title>[^<]+<\/title>/.test(html)) problems.push(`${file}: missing title`);
        const consentAt = html.indexOf('ads-consent.js');
        const gaAt = html.indexOf('__osdGa4');
        if (consentAt !== -1 && gaAt !== -1 && gaAt < consentAt) {
            problems.push(`${file}: GA4 snippet runs before ads-consent.js`);
        }

        const ldBlocks = [...html.matchAll(/<script\s+type="application\/ld\+json">([\s\S]*?)<\/script>/g)];
        const types = [];
        const seenBodies = new Set();
        ldBlocks.forEach((block, index) => {
            const body = block[1].trim();
            if (seenBodies.has(body)) problems.push(`${file}: duplicate JSON-LD block ${index + 1}`);
            seenBodies.add(body);
            try {
                jsonLdTypes(JSON.parse(body), types);
            } catch (err) {
                problems.push(`${file}: invalid JSON-LD block ${index + 1}: ${err.message}`);
            }
        });
        const typeCounts = {};
        types.forEach((type) => { typeCounts[type] = (typeCounts[type] || 0) + 1; });
        Object.entries(typeCounts).forEach(([type, count]) => {
            if (count > 1) problems.push(`${file}: duplicate JSON-LD @type ${type}`);
        });

        if (LANDING_PAGES.includes(file)) {
            ['BreadcrumbList', 'FAQPage'].forEach((type) => {
                if (!types.includes(type)) problems.push(`${file}: missing JSON-LD ${type}`);
            });
            if (!types.includes('WebApplication') && !types.includes('Article')) {
                problems.push(`${file}: missing JSON-LD WebApplication or Article`);
            }
            if (!html.includes('og-stamp.png')) problems.push(`${file}: missing og:image`);
            if (!/<meta\s+name="description"\s+content="[^"]{40,}"/.test(html)) {
                problems.push(`${file}: missing meta description`);
            }
            const words = visibleWordCount(html);
            if (words < 600) problems.push(`${file}: only ${words} words in <main> (need 600+)`);
            const withoutNoscript = html.replace(/<noscript[\s\S]*?<\/noscript>/gi, '');
            const faTags = withoutNoscript.match(/<link[^>]*font-awesome[^>]*>/gi) || [];
            faTags.forEach((tag) => {
                if (!/media=["']print["']/.test(tag)) {
                    problems.push(`${file}: Font Awesome stylesheet is render-blocking`);
                }
            });
        }

        const attrRe = /(?:href|src)="([^"]+)"/g;
        let attr;
        while ((attr = attrRe.exec(html))) {
            const asset = localAsset(attr[1]);
            if (!asset) continue;
            if (asset.includes('..') || asset.includes('\\')) {
                problems.push(`${file}: unsafe link ${attr[1]}`);
                continue;
            }
            if (!builtFiles.has(asset) && !fs.existsSync(path.join(OUT, asset))) {
                problems.push(`${file}: broken internal link ${attr[1]}`);
            }
        }
    }

    LANDING_PAGES.forEach((file) => {
        const loc = SITE_ORIGIN + '/' + file;
        if (!sitemap.includes(`<loc>${loc}</loc>`)) problems.push(`sitemap.xml missing ${loc}`);
        const block = sitemap.split(loc)[1] || '';
        const lastmod = (block.match(/<lastmod>([^<]+)<\/lastmod>/) || [])[1];
        if (lastmod !== today) problems.push(`sitemap.xml lastmod for ${file} is ${lastmod || 'missing'}, expected ${today}`);
    });

    if (problems.length) {
        problems.forEach((line) => console.error('CHECK FAIL: ' + line));
        throw new Error(`${problems.length} site check(s) failed`);
    }
    console.log(`Site checks passed (${STATIC_FILES.filter((f) => f.endsWith('.html')).length} HTML pages, GA4 deferred, landing pages linked).`);
}

applyStaticSeo();
writeSitemap();

fs.rmSync(OUT, { recursive: true, force: true });
fs.mkdirSync(OUT);

for (const file of STATIC_FILES) {
    ensureExists(file);
    if (file.endsWith('.html')) {
        const html = fs.readFileSync(file, 'utf8');
        fs.writeFileSync(path.join(OUT, file), injectGa4(html, file));
    } else {
        fs.copyFileSync(file, path.join(OUT, file));
    }
}

ensureExists('script.js');
ensureExists('styles.css');

console.log('Minifying script.js...');
execSync(`npx --yes terser script.js -o ${path.join(OUT, 'script.js')} -c -m`, {
    stdio: 'inherit'
});

console.log('Minifying styles.css...');
execSync(`npx --yes clean-css-cli -o ${path.join(OUT, 'styles.css')} styles.css`, {
    stdio: 'inherit'
});

const totalBytes = fs
    .readdirSync(OUT)
    .reduce((sum, name) => sum + fs.statSync(path.join(OUT, name)).size, 0);

fs.writeFileSync(path.join(OUT, '.nojekyll'), '');

verifyBuiltSite();

const deployed = fs.readdirSync(OUT);
const junk = deployed.filter((name) => FORBIDDEN_OUTPUT.test(name));
if (junk.length) {
    throw new Error('Refusing to deploy non-site files: ' + junk.join(', '));
}

for (const file of TOOL_FILES) {
    const html = fs.readFileSync(path.join(OUT, file), 'utf8');
    const words = wordCount(html);
    const guides = (html.match(/class="tool-guide"/g) || []).length;
    const related = (html.match(/class="related-tools"/g) || []).length;
    const footers = (html.match(/class="app-footer"/g) || []).length;
    if (guides !== 1 || related !== 1 || footers !== 1) {
        throw new Error(`${file} has guides=${guides} related=${related} footers=${footers}`);
    }
    if (words < 400) throw new Error(`${file} static word count is only ${words}`);
    if (!html.includes('tools-common.js') || !html.includes(file.replace('.html', '.js'))) {
        throw new Error(`${file} is missing its scripts`);
    }
    if (!html.includes(`href="https://onlinestampdoc.com/${file}"`)) {
        throw new Error(`${file} canonical changed or missing`);
    }
    const blocks = [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)];
    if (!blocks.length) throw new Error(`${file} missing JSON-LD`);
    let sawApp = false;
    let sawFaq = false;
    let sawCrumb = false;
    blocks.forEach((match) => {
        const data = JSON.parse(match[1]);
        const graph = data['@graph'] || [data];
        graph.forEach((node) => {
            const type = [].concat(node['@type'] || []);
            if (type.includes('WebApplication') && type.includes('SoftwareApplication')) sawApp = true;
            if (type.includes('FAQPage')) sawFaq = true;
            if (type.includes('BreadcrumbList')) sawCrumb = true;
        });
    });
    if (!sawApp || !sawFaq || !sawCrumb) {
        throw new Error(`${file} JSON-LD missing WebApplication/FAQPage/BreadcrumbList`);
    }
}

console.log(`Build complete: ${OUT}/ (${(totalBytes / 1024).toFixed(1)} KB, ${deployed.length} files)`);

/**
 * Writes indexable SEO content into HTML before GitHub Pages deploy.
 * Idempotent: marked regions are replaced on each run.
 *
 * Static blocks match what tools-common.js would inject after load
 * (guide, related tools, footer), so the runtime skips them.
 */
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const COPY = require('./tool-page-copy.js');
const SITE = 'https://onlinestampdoc.com';
const OG_IMAGE = SITE + '/og-image.png';
const CSS_VERSION = '20261218d';
const ASSET_VERSION = '20261218d';

const LINKS = [
    { href: '/', label: 'Stamp Maker' },
    { href: 'watermark-pdf.html', label: 'Watermark' },
    { href: 'sign-pdf.html', label: 'Sign PDF' },
    { href: 'date-stamp.html', label: 'Date Stamp' },
    { href: 'merge-pdf.html', label: 'Merge PDF' },
    { href: 'split-pdf.html', label: 'Split PDF' },
    { href: 'compress-pdf.html', label: 'Compress PDF' },
    { href: 'delete-pdf-pages.html', label: 'Delete Pages' },
    { href: 'organize-pdf.html', label: 'Organize PDF' },
    { href: 'extract-pdf-text.html', label: 'Extract Text' },
    { href: 'crop-pdf.html', label: 'Crop PDF' },
    { href: 'header-footer-pdf.html', label: 'Header Footer' },
    { href: 'pdf-to-jpg.html', label: 'PDF to JPG' },
    { href: 'image-to-pdf.html', label: 'Image to PDF' },
    { href: 'jpg-to-pdf.html', label: 'JPG to PDF' },
    { href: 'png-to-pdf.html', label: 'PNG to PDF' },
    { href: 'passport-photo.html', label: 'Passport Photo' },
    { href: 'rotate-pdf.html', label: 'Rotate PDF' },
    { href: 'page-numbers-pdf.html', label: 'Page Numbers' },
    { href: 'pdf-to-png.html', label: 'PDF to PNG' },
    { href: 'grayscale-pdf.html', label: 'Grayscale PDF' },
    { href: 'reverse-pdf.html', label: 'Reverse PDF' },
    { href: 'text-to-pdf.html', label: 'Text to PDF' },
    { href: 'add-blank-pages.html', label: 'Blank Pages' },
    { href: 'resize-pdf.html', label: 'Resize PDF' },
    { href: 'pdf-to-zip.html', label: 'PDF to ZIP' },
    { href: 'remove-pdf-metadata.html', label: 'Remove Metadata' },
    { href: 'nup-pdf.html', label: '2-Up PDF' },
    { href: 'flip-pdf.html', label: 'Flip PDF' },
    { href: 'compress-image.html', label: 'Compress Image' },
    { href: 'resize-image.html', label: 'Resize Image' },
    { href: 'png-to-jpg.html', label: 'PNG to JPG' },
    { href: 'jpg-to-png.html', label: 'JPG to PNG' },
    { href: 'webp-to-pdf.html', label: 'WEBP to PDF' },
    { href: 'heic-to-jpg.html', label: 'HEIC to JPG' },
    { href: 'heic-to-pdf.html', label: 'HEIC to PDF' },
    { href: 'extract-pdf-images.html', label: 'Extract Images' },
    { href: 'webp-to-jpg.html', label: 'WEBP to JPG' },
    { href: 'image-to-webp.html', label: 'Image to WEBP' },
    { href: 'crop-image.html', label: 'Crop Image' },
    { href: 'rotate-image.html', label: 'Rotate Image' },
    { href: 'flip-image.html', label: 'Flip Image' },
    { href: 'scan-to-pdf.html', label: 'Scan to PDF' },
    { href: 'split-pdf-pages.html', label: 'PDF to Single Pages' },
    { href: 'redact-pdf.html', label: 'Redact PDF' },
    { href: 'add-text-pdf.html', label: 'Add Text to PDF' },
    { href: 'fill-pdf.html', label: 'Fill PDF Form' },
    { href: 'compress-image-kb.html', label: 'Compress to 20KB' },
    { href: 'watermark-image.html', label: 'Watermark Image' },
    { href: 'avif-to-jpg.html', label: 'AVIF to JPG' }
];

const TOOL_FILES = LINKS.map((t) => t.href).filter((h) => h.endsWith('.html'));

const PAGE_DESCRIPTIONS = {
    'about.html': 'About Online Stamp Doc, a free browser-based online stamp maker and PDF toolkit. Documents stay on your device and are never uploaded.',
    'contact.html': 'Contact Online Stamp Doc about the online stamp maker, PDF tools, privacy, or advertising. We read messages sent to the published address.',
    'privacy.html': 'Privacy Policy for Online Stamp Doc. PDFs and images are processed in your browser and are not uploaded. Learn how cookies and ads work.',
    'terms.html': 'Terms of Service for Online Stamp Doc, the free online stamp maker and private PDF and image tools that run in your browser.'
};

const GUIDE_DATES = {
    'guide-business-stamps.html': '2026-05-01',
    'guide-security.html': '2026-05-01'
};

function loadGuides() {
    const ctx = { window: {} };
    vm.createContext(ctx);
    vm.runInContext(fs.readFileSync(path.join(__dirname, 'tool-guides.js'), 'utf8'), ctx);
    return ctx.window.OSD_TOOL_GUIDES;
}

function escapeHtml(str) {
    return String(str || '').replace(/[&<>"']/g, (ch) => ({
        '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
    })[ch]);
}

function textFromHtml(str) {
    return String(str || '')
        .replace(/<[^>]+>/g, '')
        .replace(/&amp;/g, '&')
        .replace(/&lt;/g, '<')
        .replace(/&gt;/g, '>')
        .replace(/&quot;/g, '"')
        .replace(/&#39;/g, "'")
        .replace(/\s+/g, ' ')
        .trim();
}

function jsonLd(data) {
    return JSON.stringify(data).replace(/</g, '\\u003c');
}

function attr(html, re) {
    const m = html.match(re);
    return m ? m[1].trim() : '';
}

function textContent(html) {
    return html
        .replace(/<script[\s\S]*?<\/script>/gi, ' ')
        .replace(/<style[\s\S]*?<\/style>/gi, ' ')
        .replace(/<[^>]+>/g, ' ')
        .replace(/&amp;/g, '&')
        .replace(/&nbsp;/g, ' ')
        .replace(/&#39;/g, "'")
        .replace(/&quot;/g, '"')
        .replace(/\s+/g, ' ')
        .trim();
}

function wordCount(html) {
    const text = textContent(html);
    return text ? text.split(/\s+/).length : 0;
}

function iconFor(href) {
    const h = String(href || '').toLowerCase();
    if (h === '/' || h.indexOf('stamp') !== -1) return 'fa-stamp';
    if (h.indexOf('passport') !== -1) return 'fa-id-card';
    if (h.indexOf('sign') !== -1) return 'fa-signature';
    if (h.indexOf('merge') !== -1) return 'fa-object-group';
    if (h.indexOf('split') !== -1) return 'fa-scissors';
    if (h.indexOf('compress') !== -1) return 'fa-file-zipper';
    if (h.indexOf('crop') !== -1) return 'fa-crop';
    if (h.indexOf('rotate') !== -1) return 'fa-rotate';
    if (h.indexOf('flip') !== -1) return 'fa-arrows-left-right';
    if (h.indexOf('scan') !== -1) return 'fa-camera';
    if (h.indexOf('redact') !== -1) return 'fa-square';
    if (h.indexOf('fill') !== -1) return 'fa-pen-to-square';
    if (h.indexOf('watermark') !== -1) return 'fa-droplet';
    if (h.indexOf('image') !== -1 || /jpg|png|webp|heic|avif/.test(h)) return 'fa-file-image';
    return 'fa-file-pdf';
}

function familiesOf(href) {
    const set = new Set();
    if (href === '/' || /stamp|sign-pdf|watermark|redact|page-numbers|header-footer|add-text/.test(href)) set.add('stamp');
    if (href === '/' || /pdf|sign-pdf|scan-to|text-to|nup-/.test(href)) set.add('pdf');
    if (/jpg|png|webp|heic|avif|image|passport|photo/.test(href)) set.add('image');
    if (!set.size) set.add('pdf');
    return set;
}

function pickRelated(current) {
    const tokens = String(current).replace('.html', '').split(/[-/.]+/).filter((t) => t && t !== 'html' && t.length > 1);
    const mine = familiesOf(current);
    return LINKS.filter((t) => t.href !== current).map((t) => {
        const hay = (t.href + ' ' + t.label).toLowerCase();
        let score = 0;
        tokens.forEach((tok) => {
            if (hay.indexOf(tok) !== -1) score += 2;
        });
        familiesOf(t.href).forEach((fam) => {
            if (mine.has(fam)) score += 3;
        });
        return { t, score };
    }).sort((a, b) => b.score - a.score || a.t.label.localeCompare(b.t.label))
        .slice(0, 6)
        .map((x) => x.t);
}

function linkList(items) {
    const links = items.map((t) => `<a href="${t.href}">${escapeHtml(t.label)}</a>`);
    if (links.length <= 1) return links.join('');
    return links.slice(0, -1).join(', ') + ' and ' + links[links.length - 1];
}

function labelFor(file) {
    const hit = LINKS.find((t) => t.href === file);
    return hit ? hit.label : file.replace('.html', '');
}

function replaceMarked(html, start, end, block) {
    const re = new RegExp(start.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '[\\s\\S]*?' + end.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
    if (re.test(html)) return html.replace(re, block);
    return null;
}

function footerHtml() {
    const tools = LINKS.map((t) => `<li><a href="${t.href}">${escapeHtml(t.label)}</a></li>`).join('');
    return `<footer class="app-footer">
        <div class="footer-content">
            <div class="footer-grid">
                <div class="footer-info">
                    <a href="/" class="logo"><i class="fa-solid fa-stamp"></i><span>Online Stamp Doc</span></a>
                    <p>Online stamp maker and private PDF tools. Files never leave your device.</p>
                </div>
                <nav class="footer-nav-col" aria-label="Popular tools">
                    <h4>Popular tools</h4>
                    <ul>
                        <li><a href="tools.html">All Tools</a></li>
                        <li><a href="/">Stamp Maker</a></li>
                        <li><a href="compress-pdf.html">Compress PDF</a></li>
                        <li><a href="merge-pdf.html">Merge PDF</a></li>
                        <li><a href="pdf-to-jpg.html">PDF to JPG</a></li>
                        <li><a href="jpg-to-pdf.html">JPG to PDF</a></li>
                        <li><a href="sign-pdf.html">Sign PDF</a></li>
                        <li><a href="add-text-pdf.html">Add Text to PDF</a></li>
                        <li><a href="passport-photo.html">Passport Photo</a></li>
                        <li><a href="compress-image-kb.html">Compress to 20KB</a></li>
                    </ul>
                </nav>
                <nav class="footer-nav-col" aria-label="Company">
                    <h4>Company</h4>
                    <ul>
                        <li><a href="about.html">About</a></li>
                        <li><a href="contact.html">Contact</a></li>
                    </ul>
                </nav>
                <nav class="footer-nav-col" aria-label="Guides">
                    <h4>Guides</h4>
                    <ul>
                        <li><a href="guide-how-to-stamp-pdf.html">How to stamp a PDF</a></li>
                        <li><a href="company-stamp-maker.html">Company stamp</a></li>
                        <li><a href="approved-paid-stamp.html">Approved &amp; paid</a></li>
                        <li><a href="invoice-stamp-maker.html">Invoice stamps</a></li>
                        <li><a href="notary-official-seal-maker.html">Official seals</a></li>
                        <li><a href="confidential-draft-stamp.html">Confidential &amp; draft</a></li>
                        <li><a href="guide-business-stamps.html">Business stamps</a></li>
                        <li><a href="guide-security.html">Security</a></li>
                    </ul>
                </nav>
                <nav class="footer-nav-col" aria-label="Legal">
                    <h4>Legal</h4>
                    <ul>
                        <li><a href="privacy.html">Privacy Policy</a></li>
                        <li><a href="terms.html">Terms of Service</a></li>
                        <li><button type="button" class="cookie-settings-link" id="footer-cookie-settings">Cookie settings</button></li>
                    </ul>
                </nav>
            </div>
            <nav class="footer-all-tools" aria-label="All tools">
                <h4>All tools</h4>
                <ul>
                    ${tools}
                </ul>
            </nav>
            <p class="footer-copy">&copy; 2026 Online Stamp Doc</p>
        </div>
    </footer>`;
}

function allToolsNav() {
    const tools = LINKS.map((t) => `<li><a href="${t.href}">${escapeHtml(t.label)}</a></li>`).join('');
    return `<nav class="footer-all-tools" aria-label="All tools">
                <h4>All tools</h4>
                <ul>
                    ${tools}
                </ul>
            </nav>
            `;
}

function guideArticle(file, guide, copy) {
    const steps = (guide.steps || []).map((step) => `<li>${escapeHtml(step)}</li>`).join('');
    const uses = copy.uses.map((item) => `<li>${escapeHtml(item)}</li>`).join('');
    const benefits = copy.benefits.map((item) => `<li>${escapeHtml(item)}</li>`).join('');
    const faqs = (guide.faqs || []).map((item) => (
        `<div class="tool-faq"><h3>${escapeHtml(item.q)}</h3><p>${escapeHtml(item.a)}</p></div>`
    )).join('');
    const related = pickRelated(file);
    const relatedLinks = linkList(related.slice(0, 3));
    return `<article class="tool-guide" aria-label="How this tool works">
        <h2>${escapeHtml(guide.title)}</h2>
        <p>${escapeHtml(guide.lead)}</p>
        <h3>How to use it</h3>
        <ol>${steps}</ol>
        <h3>Use cases</h3>
        <ul>${uses}</ul>
        <h3>Benefits</h3>
        <ul>${benefits}</ul>
        ${guide.notes ? `<p>${escapeHtml(guide.notes)}</p>` : ''}
        <p>When ${escapeHtml(labelFor(file))} is one step in a larger job, continue with ${relatedLinks}. Those pages use the same in-browser workflow, and the directory of every tool is on <a href="tools.html">all tools</a>. The <a href="guide-business-stamps.html">business stamp guide</a> explains when a visual seal is the right mark, and the <a href="guide-security.html">security guide</a> explains why the file stays in this tab.</p>
        <h3>Questions people ask</h3>
        ${faqs}
    </article>`;
}

function relatedSection(file) {
    const others = pickRelated(file);
    const cards = others.map((t) => (
        `<a href="${t.href}"><i class="fa-solid ${iconFor(t.href)}"></i><span>${escapeHtml(t.label)}</span></a>`
    )).join('');
    return `<section class="related-tools">
        <h2>You may also like</h2>
        <div class="related-tools-row">
            ${cards}
            <a href="tools.html"><i class="fa-solid fa-toolbox"></i><span>All tools</span></a>
        </div>
    </section>`;
}

function breadcrumbNav(items) {
    const parts = items.map((item, i) => {
        if (i === items.length - 1) return `<span aria-current="page">${escapeHtml(item.name)}</span>`;
        return `<a href="${item.href}">${escapeHtml(item.name)}</a>`;
    });
    return `<nav class="tool-breadcrumb" aria-label="Breadcrumb">${parts.join('<span aria-hidden="true"> / </span>')}</nav>`;
}

function breadcrumbLd(items) {
    return {
        '@type': 'BreadcrumbList',
        itemListElement: items.map((item, i) => ({
            '@type': 'ListItem',
            position: i + 1,
            name: item.name,
            item: item.item
        }))
    };
}

function toolJsonLd(file, html, guide) {
    const canonical = attr(html, /<link rel="canonical" href="([^"]+)"/);
    const description = textFromHtml(attr(html, /<meta name="description" content="([^"]*)"/));
    const h1 = textFromHtml(attr(html, /<h1[^>]*>([\s\S]*?)<\/h1>/));
    const name = h1 || labelFor(file);
    const crumbs = [
        { name: 'Home', href: '/', item: SITE + '/' },
        { name: 'All tools', href: 'tools.html', item: SITE + '/tools.html' },
        { name: labelFor(file), href: file, item: canonical }
    ];
    return {
        '@context': 'https://schema.org',
        '@graph': [
            {
                '@type': ['WebApplication', 'SoftwareApplication'],
                name,
                url: canonical,
                description,
                applicationCategory: 'BusinessApplication',
                operatingSystem: 'Web',
                browserRequirements: 'Requires JavaScript. Runs in a modern browser.',
                isAccessibleForFree: true,
                offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' },
                publisher: { '@type': 'Organization', name: 'Online Stamp Doc', url: SITE + '/' },
                image: OG_IMAGE
            },
            {
                '@type': 'FAQPage',
                mainEntity: (guide.faqs || []).map((item) => ({
                    '@type': 'Question',
                    name: item.q,
                    acceptedAnswer: { '@type': 'Answer', text: item.a }
                }))
            },
            breadcrumbLd(crumbs)
        ]
    };
}

function articleJsonLd(file, html) {
    const canonical = attr(html, /<link rel="canonical" href="([^"]+)"/);
    const description = attr(html, /<meta name="description" content="([^"]*)"/);
    const h1 = textFromHtml(attr(html, /<h1[^>]*>([\s\S]*?)<\/h1>/));
    const crumbs = [
        { name: 'Home', href: '/', item: SITE + '/' },
        { name: h1 || 'Guide', href: file, item: canonical }
    ];
    return {
        '@context': 'https://schema.org',
        '@graph': [
            {
                '@type': 'Article',
                headline: h1,
                description: textFromHtml(description),
                dateModified: GUIDE_DATES[file],
                author: { '@type': 'Organization', name: 'Online Stamp Doc', url: SITE + '/' },
                publisher: { '@type': 'Organization', name: 'Online Stamp Doc', url: SITE + '/' },
                mainEntityOfPage: canonical,
                image: OG_IMAGE
            },
            breadcrumbLd(crumbs)
        ]
    };
}

function upsertJsonLd(html, data) {
    const block = `<!-- seo-jsonld -->\n    <script type="application/ld+json">\n    ${jsonLd(data)}\n    </script>\n    <!-- /seo-jsonld -->`;
    const replaced = replaceMarked(html, '<!-- seo-jsonld -->', '<!-- /seo-jsonld -->', block);
    if (replaced) return replaced;
    return html.replace('</head>', `    ${block}\n</head>`);
}

function upsertCrumb(html, nav) {
    const block = `<!-- seo-crumb -->\n    ${nav}\n    <!-- /seo-crumb -->`;
    const replaced = replaceMarked(html, '<!-- seo-crumb -->', '<!-- /seo-crumb -->', block);
    if (replaced) return replaced;
    if (html.includes('</header>')) {
        return html.replace('</header>', `</header>\n    ${block}`);
    }
    return html.replace('<body>', `<body>\n    ${block}`);
}

function ensureMetaDescription(html, file) {
    if (html.includes('name="description"') || !PAGE_DESCRIPTIONS[file]) return html;
    const tag = `<meta name="description" content="${escapeHtml(PAGE_DESCRIPTIONS[file])}">`;
    if (html.includes('rel="canonical"')) {
        return html.replace(/(<link rel="canonical"[^>]*>)/, `$1\n    ${tag}`);
    }
    return html.replace('</head>', `    ${tag}\n</head>`);
}

function ensureSocial(html, file) {
    if (file === '404.html' || html.includes('property="og:image"')) {
        if (html.includes('name="twitter:card" content="summary"') && html.includes('property="og:image"')) {
            html = html.replace('name="twitter:card" content="summary"', 'name="twitter:card" content="summary_large_image"');
        }
        if (html.includes('property="og:image"') && !html.includes('name="twitter:image"')) {
            html = html.replace('</head>', `    <meta name="twitter:image" content="${OG_IMAGE}">\n</head>`);
        }
        return html;
    }
    const title = textFromHtml(attr(html, /<title>([\s\S]*?)<\/title>/));
    let description = textFromHtml(attr(html, /<meta name="description" content="([^"]*)"/));
    if (!description && PAGE_DESCRIPTIONS[file]) description = PAGE_DESCRIPTIONS[file];
    const canonical = attr(html, /<link rel="canonical" href="([^"]+)"/) || (SITE + '/' + file);
    const type = file.startsWith('guide-') ? 'article' : 'website';
    const tags = [
        `<meta property="og:type" content="${type}">`,
        '<meta property="og:site_name" content="Online Stamp Doc">',
        `<meta property="og:title" content="${escapeHtml(title)}">`,
        `<meta property="og:description" content="${escapeHtml(description)}">`,
        `<meta property="og:url" content="${canonical}">`,
        `<meta property="og:image" content="${OG_IMAGE}">`,
        '<meta property="og:image:width" content="1200">',
        '<meta property="og:image:height" content="630">',
        '<meta name="twitter:card" content="summary_large_image">',
        `<meta name="twitter:title" content="${escapeHtml(title)}">`,
        `<meta name="twitter:description" content="${escapeHtml(description)}">`,
        `<meta name="twitter:image" content="${OG_IMAGE}">`
    ].join('\n    ');
    if (html.includes('rel="canonical"')) {
        return html.replace(/(<link rel="canonical"[^>]*>)/, `$1\n    ${tags}`);
    }
    return html.replace('</head>', `    ${tags}\n</head>`);
}

function ensureHomepageImage(html) {
    if (!html.includes('property="og:url"')) return html;
    if (!html.includes('property="og:image"')) {
        html = html.replace(
            /(<meta property="og:url" content="[^"]*">)/,
            `$1\n    <meta property="og:image" content="${OG_IMAGE}">\n    <meta property="og:image:width" content="1200">\n    <meta property="og:image:height" content="630">`
        );
    }
    if (!html.includes('name="twitter:image"')) {
        html = html.replace(
            /(<meta name="twitter:description" content="[^"]*">)/,
            `$1\n    <meta name="twitter:image" content="${OG_IMAGE}">`
        );
    }
    html = html.replace('name="twitter:card" content="summary"', 'name="twitter:card" content="summary_large_image"');
    if (!html.includes('Online Stamp Maker')) return html;
    if (html.includes('"@type": ["WebApplication"') || html.includes('Online Stamp Maker"')) {
        /* schema added below if missing */
    }
    if (!html.includes('<!-- seo-jsonld -->') && !html.includes('"SoftwareApplication"')) {
        const data = {
            '@context': 'https://schema.org',
            '@type': ['WebApplication', 'SoftwareApplication'],
            name: 'Online Stamp Maker',
            url: SITE + '/',
            description: textFromHtml(attr(html, /<meta name="description" content="([^"]*)"/)),
            applicationCategory: 'BusinessApplication',
            operatingSystem: 'Web',
            browserRequirements: 'Requires JavaScript. Runs in a modern browser.',
            isAccessibleForFree: true,
            offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' },
            image: OG_IMAGE
        };
        html = upsertJsonLd(html, data);
    }
    return html;
}

function nonBlockingFonts(html) {
    return html.replace(
        /<link href="(https:\/\/fonts\.googleapis\.com\/css2\?[^"]+)" rel="stylesheet">/g,
        (full, url) => (
            `<link rel="preload" as="style" href="${url}">\n    ` +
            `<link rel="stylesheet" href="${url}" media="print" onload="this.media='all'">\n    ` +
            `<noscript><link rel="stylesheet" href="${url}"></noscript>`
        )
    );
}

function deferScript(html, name) {
    const re = new RegExp(`<script src="(${name}(?:\\?[^"]*)?)"(?![^>]*\\sdefer)([^>]*)><\\/script>`, 'g');
    return html.replace(re, (full, src, rest) => {
        let next = src;
        if (name === 'tools-common.js' && !next.includes('?')) next += `?v=${ASSET_VERSION}`;
        if (name === 'tools-search.js' && !next.includes('?')) next += `?v=${ASSET_VERSION}`;
        if (name === 'ads-consent.js') next = next.replace(/\?v=[^"]*/, `?v=${ASSET_VERSION}`);
        return `<script src="${next}" defer${rest}></script>`;
    });
}

function bumpAssetVersions(html) {
    return html
        .replace(/styles\.css\?v=[^"]+/g, `styles.css?v=${CSS_VERSION}`)
        .replace(/tools\.css\?v=[^"]+/g, `tools.css?v=${CSS_VERSION}`)
        .replace(/ads-consent\.js\?v=[^"]+/g, `ads-consent.js?v=${ASSET_VERSION}`)
        .replace(/tools-search\.js\?v=[^"]+/g, `tools-search.js?v=${ASSET_VERSION}`)
        .replace(/tools-common\.js\?v=[^"]+/g, `tools-common.js?v=${ASSET_VERSION}`);
}

const CRITICAL_CSS = `<style id="critical-css">
body{margin:0;background:#f5f7fb;color:#1f2937;font-family:Outfit,system-ui,-apple-system,"Segoe UI",sans-serif}
.app-header{display:flex;align-items:center;justify-content:space-between;gap:.75rem;padding:.75rem 1rem;background:#fff;border-bottom:1px solid #e6eaf0}
.logo{display:flex;align-items:center;gap:.5rem;color:#e5322d;font-weight:700;text-decoration:none;font-size:1.15rem}
.hero-section.hero-compact{padding:.65rem .9rem .1rem;text-align:center}
.hero-title{font-size:clamp(1.7rem,6.6vw,2.05rem);line-height:1.15;font-weight:800;letter-spacing:-.03em;margin:0 0 .35rem;color:#1f2937}
.hero-gradient{color:#e5322d}
.hero-subtitle{font-size:1.02rem;line-height:1.5;color:#4b5563;margin:0 auto .75rem;max-width:40rem}
.cookie-banner{position:fixed;left:0;right:0;bottom:0;transform:translateY(110%);visibility:hidden;pointer-events:none}
</style>`;

function optimizeHomepageCss(html) {
    if (!html.includes('id="critical-css"')) {
        html = html.replace('</head>', `    ${CRITICAL_CSS}\n</head>`);
    }
    if (html.includes('rel="preload" href="styles.css')) return html;
    html = html.replace(
        /<link rel="stylesheet" href="(styles\.css\?v=[^"]+)">/,
        (full, href) => (
            `<link rel="preload" href="${href}" as="style">\n    ` +
            `<link rel="stylesheet" href="${href}" media="print" onload="this.media='all'">\n    ` +
            `<noscript><link rel="stylesheet" href="${href}"></noscript>`
        )
    );
    return html;
}

function ensureAllToolsFooter(html) {
    if (html.includes('class="footer-all-tools"')) return html;
    if (!html.includes('class="footer-copy"')) {
        if (html.includes('<script src="tools-common.js')) {
            return html.replace('<script src="tools-common.js', `${footerHtml()}\n    <script src="tools-common.js`);
        }
        return html.replace('</body>', `${footerHtml()}\n</body>`);
    }
    return html.replace('<p class="footer-copy">', `${allToolsNav()}<p class="footer-copy">`);
}

function renderToolPage(file, html, guides) {
    const guide = guides[file];
    const copy = COPY[file];
    if (!guide) throw new Error(`Missing tool guide for ${file}`);
    if (!copy) throw new Error(`Missing unique copy for ${file}`);
    const canonical = attr(html, /<link rel="canonical" href="([^"]+)"/);
    const crumbs = [
        { name: 'Home', href: '/' },
        { name: 'All tools', href: 'tools.html' },
        { name: labelFor(file), href: file }
    ];
    const staticBlock = `<!-- seo-static -->
    ${guideArticle(file, guide, copy)}
    ${relatedSection(file)}
    ${footerHtml()}
    <!-- /seo-static -->`;
    let next = html;
    const replaced = replaceMarked(next, '<!-- seo-static -->', '<!-- /seo-static -->', staticBlock);
    if (replaced) next = replaced;
    else if (next.includes('<script src="tools-common.js')) {
        next = next.replace('<script src="tools-common.js', `${staticBlock}\n    <script src="tools-common.js`);
    } else {
        throw new Error(`No tools-common.js anchor in ${file}`);
    }
    next = upsertCrumb(next, breadcrumbNav(crumbs));
    next = upsertJsonLd(next, toolJsonLd(file, next, guide));
    if (!next.includes('data-publisher-content')) {
        next = next.replace('<body>', '<body data-publisher-content="ready">');
    }
    if (canonical && attr(next, /<link rel="canonical" href="([^"]+)"/) !== canonical) {
        throw new Error(`Canonical changed on ${file}`);
    }
    return next;
}

function renderGuide(file, html) {
    const h1 = textFromHtml(attr(html, /<h1[^>]*>([\s\S]*?)<\/h1>/));
    let next = upsertCrumb(html, breadcrumbNav([
        { name: 'Home', href: '/' },
        { name: h1 || 'Guide', href: file }
    ]));
    next = upsertJsonLd(next, articleJsonLd(file, next));
    next = ensureAllToolsFooter(next);
    return next;
}

function renderToolsIndex(html) {
    let next = upsertCrumb(html, breadcrumbNav([
        { name: 'Home', href: '/' },
        { name: 'All tools', href: 'tools.html' }
    ]));
    const canonical = attr(next, /<link rel="canonical" href="([^"]+)"/);
    const data = {
        '@context': 'https://schema.org',
        '@graph': [
            {
                '@type': 'CollectionPage',
                name: 'All document tools',
                url: canonical,
                description: textFromHtml(attr(next, /<meta name="description" content="([^"]*)"/)),
                isPartOf: { '@type': 'WebSite', name: 'Online Stamp Doc', url: SITE + '/' }
            },
            breadcrumbLd([
                { name: 'Home', item: SITE + '/' },
                { name: 'All tools', item: canonical }
            ])
        ]
    };
    next = upsertJsonLd(next, data);
    next = ensureAllToolsFooter(next);
    return next;
}

function applyFile(file, guides) {
    const full = path.join(__dirname, file);
    let html = fs.readFileSync(full, 'utf8');
    const canonical = attr(html, /<link rel="canonical" href="([^"]+)"/);
    if (!html.includes("e.touches.length > 1")) {
        html = html.replace(
            '(function () {\n',
            '(function () {\n' +
            '            document.addEventListener(\'touchmove\', function (e) {\n' +
            '                if (e.touches && e.touches.length > 1) e.preventDefault();\n' +
            '            }, { passive: false });\n' +
            '            [\'gesturestart\', \'gesturechange\', \'gestureend\'].forEach(function (name) {\n' +
            '                document.addEventListener(name, function (e) { e.preventDefault(); }, { passive: false });\n' +
            '            });\n'
        );
    }
    html = bumpAssetVersions(html);
    html = html.replace(
        /<meta name="viewport" content="[^"]*">/,
        '<meta name="viewport" content="width=device-width, initial-scale=1, minimum-scale=1, maximum-scale=1, user-scalable=no, viewport-fit=cover">'
    );
    html = ensureMetaDescription(html, file);
    html = nonBlockingFonts(html);
    html = deferScript(html, 'ads-consent.js');
    html = deferScript(html, 'tools-search.js');
    html = deferScript(html, 'tools-common.js');
    if (TOOL_FILES.includes(file)) html = renderToolPage(file, html, guides);
    else if (GUIDE_DATES[file]) html = renderGuide(file, html);
    else if (file === 'tools.html') html = renderToolsIndex(html);
    else if (file !== '404.html') html = ensureAllToolsFooter(html);
    if (file === 'index.html') {
        html = ensureHomepageImage(html);
        html = optimizeHomepageCss(html);
    } else if (file !== '404.html') {
        html = ensureSocial(html, file);
    }
    if (canonical && attr(html, /<link rel="canonical" href="([^"]+)"/) !== canonical) {
        throw new Error(`Canonical URL changed while rendering ${file}`);
    }
    fs.writeFileSync(full, html);
}

function apply() {
    const guides = loadGuides();
    const missingCopy = TOOL_FILES.filter((f) => !COPY[f]);
    if (missingCopy.length) throw new Error('Missing copy for ' + missingCopy.join(', '));
    const missingGuides = TOOL_FILES.filter((f) => !guides[f]);
    if (missingGuides.length) throw new Error('Missing guides for ' + missingGuides.join(', '));

    const files = fs.readdirSync(__dirname).filter((name) => name.endsWith('.html') && !name.includes('madadkhan'));
    files.forEach((file) => applyFile(file, guides));
    console.log(`Applied static SEO to ${files.length} HTML files`);
}

if (require.main === module) apply();

module.exports = { apply, wordCount, TOOL_FILES };


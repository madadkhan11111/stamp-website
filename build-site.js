/**
 * Builds a clean deployable site/ folder:
 * - excludes madadkhan drafts, deploy scripts, and repo junk
 * - minifies script.js and styles.css for production
 */
const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');
const { apply: applyStaticSeo, wordCount, TOOL_FILES } = require('./apply-static-seo');

const OUT = 'site';

const STATIC_FILES = [
    'index.html',
    '404.html',
    'about.html',
    'contact.html',
    'privacy.html',
    'terms.html',
    'guide-business-stamps.html',
    'guide-security.html',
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

function writeSitemap() {
    const today = new Date().toISOString().slice(0, 10);
    const htmlPages = STATIC_FILES.filter((f) => f.endsWith('.html') && f !== '404.html');
    const rank = (file) => {
        if (file === 'index.html') return 0;
        if (file === 'tools.html') return 1;
        if (file.startsWith('guide-')) return 3;
        if (file === 'about.html' || file === 'contact.html') return 4;
        if (file === 'privacy.html' || file === 'terms.html') return 5;
        return 2;
    };
    htmlPages.sort((a, b) => rank(a) - rank(b) || a.localeCompare(b));

    const urls = htmlPages.map((file) => {
        let loc = 'https://onlinestampdoc.com/' + file;
        let changefreq = 'weekly';
        let priority = '0.95';
        if (file === 'index.html') {
            loc = 'https://onlinestampdoc.com/';
            changefreq = 'daily';
            priority = '1.0';
        } else if (file.startsWith('guide-')) {
            priority = '0.9';
        } else if (file === 'about.html' || file === 'contact.html') {
            changefreq = 'monthly';
            priority = '0.8';
        } else if (file === 'privacy.html' || file === 'terms.html') {
            changefreq = 'yearly';
            priority = '0.5';
        }
        return [
            '    <url>',
            `        <loc>${loc}</loc>`,
            `        <lastmod>${today}</lastmod>`,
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

applyStaticSeo();
writeSitemap();

fs.rmSync(OUT, { recursive: true, force: true });
fs.mkdirSync(OUT);

for (const file of STATIC_FILES) {
    ensureExists(file);
    fs.copyFileSync(file, path.join(OUT, file));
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

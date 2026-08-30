'use strict';

const cheerio = require('cheerio');
const { request } = require('./http');

function issue(category, severity, message, detail) {
    return { category, severity, message, ...(detail ? { detail } : {}) };
}

async function auditPage(url, options = {}) {
    const started = Date.now();
    const response = await request(url, { timeout: options.timeout });
    const responseTimeMs = Date.now() - started;
    const issues = [];
    const headers = response.headers || {};
    const contentType = headers['content-type'] || '';

    if (response.status >= 400) issues.push(issue('availability', 'error', `Page returned HTTP ${response.status}`));
    if (responseTimeMs > 3000) issues.push(issue('performance', 'warning', `Slow response: ${responseTimeMs} ms`));
    if (!headers['content-security-policy']) issues.push(issue('security', 'warning', 'Missing Content-Security-Policy header'));
    if (!headers['x-content-type-options']) issues.push(issue('security', 'warning', 'Missing X-Content-Type-Options header'));
    if (!headers['referrer-policy']) issues.push(issue('security', 'info', 'Missing Referrer-Policy header'));
    if (new URL(url).protocol === 'https:' && !headers['strict-transport-security']) {
        issues.push(issue('security', 'warning', 'Missing Strict-Transport-Security header'));
    }

    const metrics = { status: response.status, responseTimeMs, contentBytes: Buffer.byteLength(String(response.data || '')), title: null };
    if (contentType.includes('text/html')) {
        const $ = cheerio.load(response.data);
        const title = $('title').first().text().trim();
        const description = $('meta[name="description"]').attr('content')?.trim();
        const h1Count = $('h1').length;
        metrics.title = title || null;
        metrics.images = $('img').length;
        metrics.forms = $('form').length;

        if (!title) issues.push(issue('seo', 'error', 'Missing page title'));
        else if (title.length < 10 || title.length > 60) issues.push(issue('seo', 'warning', `Title length is ${title.length}; recommended range is 10-60`));
        if (!description) issues.push(issue('seo', 'warning', 'Missing meta description'));
        if (h1Count === 0) issues.push(issue('seo', 'warning', 'Missing H1 heading'));
        if (h1Count > 1) issues.push(issue('seo', 'info', `Multiple H1 headings found (${h1Count})`));

        $('img').each((_, element) => {
            if (!$(element).is('[alt]')) issues.push(issue('accessibility', 'warning', 'Image missing alt attribute', $(element).attr('src') || '(no src)'));
        });
        $('html').each((_, element) => {
            if (!$(element).attr('lang')) issues.push(issue('accessibility', 'warning', 'HTML document is missing a lang attribute'));
        });
        $('input, select, textarea').each((_, element) => {
            const id = $(element).attr('id');
            const labelled = $(element).attr('aria-label') || $(element).attr('aria-labelledby') || (id && $(`label[for="${id}"]`).length);
            const type = ($(element).attr('type') || '').toLowerCase();
            if (!labelled && type !== 'hidden' && type !== 'submit' && type !== 'button') {
                issues.push(issue('forms', 'warning', 'Form control has no accessible label', $(element).attr('name') || id || element.name));
            }
        });
        $('a[target="_blank"]').each((_, element) => {
            const rel = ($(element).attr('rel') || '').split(/\s+/);
            if (!rel.includes('noopener')) issues.push(issue('security', 'info', 'New-tab link is missing rel="noopener"', $(element).attr('href')));
        });
    } else {
        issues.push(issue('content', 'info', `Content is not HTML (${contentType || 'unknown type'})`));
    }

    return { url, checkedAt: new Date().toISOString(), metrics, issues };
}

module.exports = { auditPage };

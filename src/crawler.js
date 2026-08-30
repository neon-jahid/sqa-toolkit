const axios = require('axios');
const cheerio = require('cheerio');
const { URL } = require('url');

const { normalizeUrl, shouldIgnore, isInternal } = require('./utils');

const USER_AGENT = 'Mozilla/5.0 (SQA Broken Link Checker)';

async function crawlPage(pageUrl, baseDomain, timeout = 10000) {
    const result = {
        pageUrl,
        links: [],
        error: null,
    };

    try {
        const response = await axios.get(pageUrl, {
            timeout,
            headers: {
                'User-Agent': USER_AGENT,
            },
            validateStatus: () => true,
        });

        if (response.status >= 400) {
            result.error = `HTTP ${response.status}`;

            return result;
        }

        const contentType = response.headers['content-type'] || '';

        if (!contentType.includes('text/html')) {
            return result;
        }

        const $ = cheerio.load(response.data);

        $('a[href]').each((_, element) => {
            const href = $(element).attr('href');

            const text = $(element).text().replace(/\s+/g, ' ').trim();

            if (shouldIgnore(href)) return;

            try {
                const absolute = new URL(href, pageUrl);

                if (absolute.protocol !== 'http:' && absolute.protocol !== 'https:') return;

                const normalized = normalizeUrl(absolute.href);

                if (!normalized) return;

                result.links.push({
                    url: normalized,
                    text,
                    internal: isInternal(normalized, baseDomain),
                });
            } catch {}
        });

        return result;
    } catch (error) {
        result.error = error.message;

        return result;
    }
}

module.exports = {
    crawlPage,
};

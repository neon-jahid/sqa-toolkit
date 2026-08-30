const { URL } = require('url');

function normalizeUrl(url) {
    try {
        const parsed = new URL(url);

        parsed.hash = '';

        if (parsed.pathname !== '/') {
            parsed.pathname = parsed.pathname.replace(/\/+$/, '');
        }

        return parsed.href;
    } catch {
        return null;
    }
}

function isInternal(url, baseDomain) {
    try {
        return new URL(url).hostname === baseDomain;
    } catch {
        return false;
    }
}

function shouldIgnore(href) {
    if (!href) return true;

    const ignored = ['#', 'mailto:', 'tel:', 'javascript:', 'data:'];

    return ignored.some((item) => href.startsWith(item));
}

function sleep(ms) {
    return new Promise((resolve) => setTimeout(resolve, ms));
}

module.exports = {
    normalizeUrl,
    isInternal,
    shouldIgnore,
    sleep,
};

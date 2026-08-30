'use strict';

const { URL } = require('url');
const { crawlPage } = require('./crawler');
const { checkLink, runConcurrent } = require('./linkChecker');
const { isInternal } = require('./utils');

async function auditLinks(startUrl, options = {}, onProgress = () => {}) {
    const baseDomain = new URL(startUrl).hostname;
    const queue = [startUrl];
    const visited = new Set();
    const discovered = new Map();

    while (queue.length && visited.size < options.maxPages) {
        const current = queue.shift();
        if (visited.has(current)) continue;
        visited.add(current);
        onProgress(`Crawling [${visited.size}/${options.maxPages}] ${current}`);
        const page = await crawlPage(current, baseDomain, options.timeout);
        if (page.error) continue;
        for (const link of page.links) {
            if (!discovered.has(link.url)) discovered.set(link.url, { source: current, text: link.text, url: link.url, type: link.internal ? 'Internal' : 'External' });
            if (link.internal && !visited.has(link.url)) queue.push(link.url);
        }
    }

    let links = [...discovered.values()];
    if (!options.external) links = links.filter((link) => isInternal(link.url, baseDomain));
    let count = 0;
    const results = await runConcurrent(links, options.concurrency, async (item) => {
        const result = await checkLink(item.url, options.timeout);
        count += 1;
        onProgress(`Checking [${count}/${links.length}] ${item.url}`);
        return { ...item, ...result };
    });
    return {
        summary: {
            pagesCrawled: visited.size, linksFound: discovered.size, linksChecked: results.length,
            working: results.filter((item) => !item.broken).length,
            broken: results.filter((item) => item.broken).length,
            redirects: results.filter((item) => item.redirected).length,
        },
        results,
    };
}

module.exports = { auditLinks };

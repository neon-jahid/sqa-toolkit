const axios = require('axios');

const USER_AGENT = 'Mozilla/5.0 (SQA Broken Link Checker)';

async function checkLink(url, timeout = 10000) {
    try {
        let response;

        response = await axios.head(url, {
            timeout,
            maxRedirects: 5,
            headers: {
                'User-Agent': USER_AGENT,
            },
            validateStatus: () => true,
        });

        if (response.status === 405) {
            response = await axios.get(url, {
                timeout,
                maxRedirects: 5,
                headers: {
                    'User-Agent': USER_AGENT,
                },
                validateStatus: () => true,
            });
        }

        const finalUrl = response.request?.res?.responseUrl || url;

        return {
            url,
            status: response.status,
            finalUrl,
            broken: response.status >= 400,
            redirected: finalUrl !== url,
            error: null,
        };
    } catch (error) {
        return {
            url,
            status: null,
            finalUrl: null,
            broken: true,
            redirected: false,
            error: error.message,
        };
    }
}

async function runConcurrent(items, limit, worker) {
    const results = [];
    let index = 0;

    async function runner() {
        while (true) {
            const current = index++;

            if (current >= items.length) break;

            const result = await worker(items[current]);

            results.push(result);
        }
    }

    const workers = [];

    for (let i = 0; i < limit; i++) {
        workers.push(runner());
    }

    await Promise.all(workers);

    return results;
}

module.exports = {
    checkLink,
    runConcurrent,
};

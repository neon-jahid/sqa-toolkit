'use strict';

const axios = require('axios');
const USER_AGENT = 'Mozilla/5.0 (compatible; SQA-Toolkit/2.0; +quality-audit)';

function request(url, options = {}) {
    const { headers, ...rest } = options;
    return axios({
        method: 'get',
        url,
        timeout: options.timeout || 10000,
        maxRedirects: 5,
        headers: { 'User-Agent': USER_AGENT, ...(headers || {}) },
        validateStatus: () => true,
        ...rest,
    });
}

module.exports = { USER_AGENT, request };

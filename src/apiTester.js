'use strict';

const { request } = require('./http');

const METHODS = new Set(['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'HEAD', 'OPTIONS']);

function parseHeaders(values = []) {
    return Object.fromEntries(values.map((value) => {
        const separator = value.indexOf(':');
        if (separator < 1) throw new Error(`Invalid header "${value}"; use "Name: value"`);
        return [value.slice(0, separator).trim(), value.slice(separator + 1).trim()];
    }));
}

function redactHeaders(headers) {
    const sensitive = /^(authorization|proxy-authorization|cookie|set-cookie|x-api-key)$/i;
    return Object.fromEntries(Object.entries(headers).map(([name, value]) => [name, sensitive.test(name) ? '[REDACTED]' : value]));
}

function parseExpected(value) {
    try { return JSON.parse(value); } catch { return value; }
}

function getPath(object, path) {
    return path.split('.').reduce((current, key) => current?.[key], object);
}

function parseBody(body) {
    if (body === undefined) return undefined;
    try { return JSON.parse(body); } catch { throw new Error('--body must contain valid JSON'); }
}

async function testApi(url, options = {}) {
    const method = options.method || 'GET';
    if (!METHODS.has(method)) throw new Error(`Unsupported HTTP method: ${method}`);
    const headers = parseHeaders(options.headers);
    const data = parseBody(options.body);
    if (data !== undefined && !Object.keys(headers).some((name) => name.toLowerCase() === 'content-type')) headers['Content-Type'] = 'application/json';

    const started = Date.now();
    const response = await request(url, { method, headers, data, timeout: options.timeout });
    const responseTimeMs = Date.now() - started;
    const assertions = [];
    const add = (name, expected, actual, passed) => assertions.push({ name, expected, actual, passed });

    if (options.expectStatus) add('status', options.expectStatus, response.status, response.status === options.expectStatus);
    else add('status', '200-399', response.status, response.status >= 200 && response.status < 400);
    if (options.maxTime) add('response time', `<= ${options.maxTime} ms`, `${responseTimeMs} ms`, responseTimeMs <= options.maxTime);
    if (options.expectContains !== undefined) {
        const actual = typeof response.data === 'string' ? response.data : JSON.stringify(response.data);
        add('response contains', options.expectContains, actual.includes(options.expectContains), actual.includes(options.expectContains));
    }
    for (const expression of options.expectFields || []) {
        const separator = expression.indexOf('=');
        if (separator < 1) throw new Error(`Invalid field assertion "${expression}"; use "path=value"`);
        const path = expression.slice(0, separator);
        const expected = parseExpected(expression.slice(separator + 1));
        const actual = getPath(response.data, path);
        add(`field ${path}`, expected, actual, actual === expected);
    }

    return {
        checkedAt: new Date().toISOString(),
        request: { url, method, headers: redactHeaders(headers), bodyIncluded: data !== undefined },
        response: { status: response.status, statusText: response.statusText, responseTimeMs, headers: response.headers, data: response.data },
        assertions,
        passed: assertions.every((assertion) => assertion.passed),
    };
}

module.exports = { getPath, parseHeaders, testApi };

'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const { parseArgs } = require('../src/config');
const { auditPage } = require('../src/audit');
const { auditLinks } = require('../src/linkAudit');
const { testApi } = require('../src/apiTester');

test('CLI options are parsed and validated', () => {
    const parsed = parseArgs(['links', 'https://example.com', '--external', '--max-pages', '5']);
    assert.equal(parsed.command, 'links');
    assert.equal(parsed.options.external, true);
    assert.equal(parsed.options.maxPages, 5);
    assert.throws(() => parseArgs(['page', 'https://example.com', '--timeout', 'zero']), /positive integer/);
});

test('API testing sends JSON and evaluates assertions safely', async (context) => {
    const server = http.createServer((request, response) => {
        let body = '';
        request.on('data', (chunk) => { body += chunk; });
        request.on('end', () => {
            response.writeHead(201, { 'Content-Type': 'application/json' });
            response.end(JSON.stringify({ data: { id: 42, name: JSON.parse(body).name }, authenticated: request.headers.authorization === 'Bearer secret' }));
        });
    });
    await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
    context.after(() => new Promise((resolve) => server.close(resolve)));
    const url = `http://127.0.0.1:${server.address().port}/users`;

    const result = await testApi(url, {
        method: 'POST', timeout: 2000, maxTime: 1000,
        headers: ['Authorization: Bearer secret'],
        body: '{"name":"Tester"}', expectStatus: 201,
        expectContains: 'Tester', expectFields: ['data.id=42', 'authenticated=true'],
    });
    assert.equal(result.passed, true);
    assert.equal(result.request.headers.Authorization, '[REDACTED]');
    assert.equal(result.response.data.data.name, 'Tester');
    assert.ok(result.assertions.every((assertion) => assertion.passed));
});

test('API testing records failed assertions', async (context) => {
    const server = http.createServer((_, response) => {
        response.writeHead(200, { 'Content-Type': 'application/json' });
        response.end('{"ok":false}');
    });
    await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
    context.after(() => new Promise((resolve) => server.close(resolve)));
    const result = await testApi(`http://127.0.0.1:${server.address().port}/`, { timeout: 2000, headers: [], expectFields: ['ok=true'] });
    assert.equal(result.passed, false);
});

test('page and link audits detect common quality failures', async (context) => {
    const server = http.createServer((request, response) => {
        if (request.url === '/missing') {
            response.writeHead(404, { 'Content-Type': 'text/plain' });
            return response.end('missing');
        }
        response.writeHead(200, { 'Content-Type': 'text/html', 'X-Content-Type-Options': 'nosniff' });
        response.end('<html><head><title>Short</title></head><body><img src="x.png"><form><input name="email"></form><a href="/missing">Bad</a></body></html>');
    });
    await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
    context.after(() => new Promise((resolve) => server.close(resolve)));
    const url = `http://127.0.0.1:${server.address().port}/`;

    const page = await auditPage(url, { timeout: 2000 });
    assert.ok(page.issues.some((item) => item.category === 'accessibility'));
    assert.ok(page.issues.some((item) => item.category === 'forms'));
    assert.ok(page.issues.some((item) => item.message === 'Missing meta description'));

    const links = await auditLinks(url, { timeout: 2000, maxPages: 2, concurrency: 2, external: false });
    assert.equal(links.summary.broken, 1);
    assert.equal(links.results[0].status, 404);
});

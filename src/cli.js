'use strict';

const { version } = require('../package.json');
const { parseArgs } = require('./config');
const { normalizeUrl } = require('./utils');
const { auditLinks } = require('./linkAudit');
const { auditPage } = require('./audit');
const { testApi } = require('./apiTester');
const { saveReports, saveAuditReport } = require('./reporter');

const HELP = `
SQA Toolkit v${version}

Usage:
  sqa-toolkit audit <url> [options]    Run all quality checks
  sqa-toolkit links <url> [options]    Crawl and validate links
  sqa-toolkit page <url> [options]     Check SEO, a11y, security and performance
  sqa-toolkit api <url> [options]      Test a REST API endpoint and assertions

Options:
  --external              Include external links
  --max-pages <number>    Crawl limit (default: 100)
  --concurrency <number>  Link workers (default: 10)
  --timeout <ms>          Request timeout (default: 10000)
  --output <directory>    Report directory (default: reports)

API options:
  --method <method>             GET, POST, PUT, PATCH, DELETE, HEAD or OPTIONS
  --header "Name: value"        Request header (repeatable)
  --body '{"key":"value"}'     JSON request body
  --expect-status <code>        Expected HTTP status
  --expect-contains <text>      Text expected anywhere in the response
  --expect-field <path=value>   Expected JSON field (repeatable; dot notation)
  --max-time <ms>               Maximum acceptable response time
  -h, --help              Show help
  -v, --version           Show version
`;

function printPage(result) {
    console.log(`\nPage: ${result.url}`);
    console.log(`HTTP ${result.metrics.status} | ${result.metrics.responseTimeMs} ms | ${result.metrics.contentBytes} bytes`);
    if (!result.issues.length) console.log('No heuristic issues found.');
    for (const item of result.issues) console.log(`[${item.severity.toUpperCase()}] ${item.category}: ${item.message}${item.detail ? ` (${item.detail})` : ''}`);
}

async function run(argv) {
    const parsed = parseArgs(argv);
    if (parsed.options.version) return console.log(version);
    if (parsed.options.help || !parsed.command) return console.log(HELP);
    if (!['audit', 'links', 'page', 'api'].includes(parsed.command)) throw new Error(`Unknown command: ${parsed.command}\n${HELP}`);
    const url = normalizeUrl(parsed.url);
    if (!url || !/^https?:/.test(url)) throw new Error('Provide a valid http:// or https:// URL');

    console.log(`SQA Toolkit | ${parsed.command.toUpperCase()} | ${url}`);
    let linkReport;
    let pageReport;
    let apiReport;
    if (parsed.command === 'links' || parsed.command === 'audit') {
        linkReport = await auditLinks(url, parsed.options, (message) => console.log(message));
        console.log(`\nLinks: ${linkReport.summary.working} working, ${linkReport.summary.broken} broken, ${linkReport.summary.redirects} redirects`);
    }
    if (parsed.command === 'page' || parsed.command === 'audit') {
        pageReport = await auditPage(url, parsed.options);
        printPage(pageReport);
    }
    if (parsed.command === 'api') {
        apiReport = await testApi(url, parsed.options);
        console.log(`\n${apiReport.request.method} ${url}`);
        console.log(`HTTP ${apiReport.response.status} | ${apiReport.response.responseTimeMs} ms`);
        for (const assertion of apiReport.assertions) {
            console.log(`${assertion.passed ? 'PASS' : 'FAIL'} | ${assertion.name} | expected: ${JSON.stringify(assertion.expected)} | actual: ${JSON.stringify(assertion.actual)}`);
        }
    }

    const files = parsed.command === 'links'
        ? saveReports(linkReport.results, linkReport.summary, parsed.options.output)
        : saveAuditReport(
            apiReport || { generatedAt: new Date().toISOString(), target: url, page: pageReport, links: linkReport },
            parsed.options.output,
        );
    console.log(`\nReport: ${files.jsonPath}`);
    if (files.csvPath) console.log(`CSV: ${files.csvPath}`);
    const failures = (linkReport?.summary.broken || 0)
        + (pageReport?.issues.filter((item) => item.severity === 'error').length || 0)
        + (apiReport && !apiReport.passed ? 1 : 0);
    if (failures) process.exitCode = 1;
}

module.exports = { HELP, run };

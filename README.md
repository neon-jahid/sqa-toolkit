# SQA Toolkit

A dependency-light website and REST API quality CLI for repeatable manual checks and CI smoke tests.

## Checks

- Crawls internal pages and validates internal or external links
- Flags missing or unusually sized titles, missing descriptions, and heading issues
- Finds missing image alt text, document language, and form labels
- Reviews common browser security headers and unsafe new-tab links
- Records HTTP status, response time, response size, redirects, and request errors
- Produces timestamped JSON reports; link-only runs also produce CSV
- Tests REST methods, headers, JSON bodies, statuses, content, nested JSON fields, and response-time limits

These are fast heuristic checks, not a replacement for browser-based accessibility, security, or performance testing.

## Usage

```powershell
npm install
node index.js audit https://example.com
node index.js links https://example.com --external --max-pages 25
node index.js page https://example.com --timeout 15000 --output artifacts
node index.js api https://api.example.com/users/1 --expect-status 200 --expect-field active=true
```

Commands:

- `audit`: runs page quality checks and the link crawler
- `links`: runs only the crawler and link validator
- `page`: audits one page for SEO, accessibility, forms, headers, and response performance
- `api`: calls a REST endpoint and evaluates response assertions

## API testing

GET request with response assertions:

```powershell
node index.js api https://api.example.com/users/1 --expect-status 200 --expect-field data.id=1 --max-time 2000
```

POST JSON with headers (repeat `--header` and `--expect-field` as needed):

```powershell
node index.js api https://api.example.com/users --method POST --header "Authorization: Bearer TOKEN" --body '{"name":"Test User"}' --expect-status 201 --expect-field name="Test User"
```

Authorization, cookie, and API-key values are redacted in saved reports. Reports include the complete API response, status, timing, response headers, and assertion results.

Run `node index.js --help` for all options. Exit code `1` indicates broken links or error-level findings, making the CLI suitable for CI quality gates. Exit code `2` indicates invalid input or a fatal execution error.

## Development

```powershell
npm test
npm start
```

'use strict';

const DEFAULTS = Object.freeze({ maxPages: 100, concurrency: 10, timeout: 10000, external: false, output: 'reports' });

function positiveInteger(value, name) {
    const parsed = Number(value);
    if (!Number.isInteger(parsed) || parsed < 1) throw new Error(`${name} must be a positive integer`);
    return parsed;
}

function parseArgs(argv) {
    const options = { ...DEFAULTS, headers: [], expectFields: [] };
    const positional = [];
    const values = new Set([
        '--max-pages', '--concurrency', '--timeout', '--output', '--method', '--header', '--body',
        '--expect-status', '--expect-contains', '--expect-field', '--max-time',
    ]);
    for (let index = 0; index < argv.length; index += 1) {
        const arg = argv[index];
        if (arg === '--external') options.external = true;
        else if (arg === '--help' || arg === '-h') options.help = true;
        else if (arg === '--version' || arg === '-v') options.version = true;
        else if (values.has(arg)) {
            if (!argv[index + 1] || argv[index + 1].startsWith('--')) throw new Error(`Missing value for ${arg}`);
            const value = argv[++index];
            if (arg === '--max-pages') options.maxPages = positiveInteger(value, arg);
            if (arg === '--concurrency') options.concurrency = positiveInteger(value, arg);
            if (arg === '--timeout') options.timeout = positiveInteger(value, arg);
            if (arg === '--output') options.output = value;
            if (arg === '--method') options.method = value.toUpperCase();
            if (arg === '--header') options.headers.push(value);
            if (arg === '--body') options.body = value;
            if (arg === '--expect-status') options.expectStatus = positiveInteger(value, arg);
            if (arg === '--expect-contains') options.expectContains = value;
            if (arg === '--expect-field') options.expectFields.push(value);
            if (arg === '--max-time') options.maxTime = positiveInteger(value, arg);
        } else if (arg.startsWith('-')) throw new Error(`Unknown option: ${arg}`);
        else positional.push(arg);
    }
    return { command: positional[0], url: positional[1], options };
}

module.exports = { DEFAULTS, parseArgs };

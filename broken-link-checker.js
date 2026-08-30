#!/usr/bin/env node
'use strict';

const { run } = require('./src/cli');

console.warn('Note: broken-link-checker.js is retained for compatibility; prefer index.js links <url>.');
run(['links', ...process.argv.slice(2)]).catch((error) => {
    console.error(`\nFatal: ${error.message}`);
    process.exitCode = 2;
});

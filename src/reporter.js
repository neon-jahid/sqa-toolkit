const fs = require('fs');
const path = require('path');

function ensureReportDirectory(output = 'reports') {
    const dir = path.resolve(process.cwd(), output);

    if (!fs.existsSync(dir)) {
        fs.mkdirSync(dir, { recursive: true });
    }

    return dir;
}

function escapeCSV(value) {
    if (value === null || value === undefined) return '';

    const text = String(value).replace(/"/g, '""');

    return `"${text}"`;
}

function generateCSV(results) {
    const headers = ['Source Page', 'Link Text', 'Target URL', 'Type', 'Status', 'Broken', 'Redirected', 'Final URL', 'Error'];

    const rows = results.map((item) => [item.source, item.text, item.url, item.type, item.status, item.broken, item.redirected, item.finalUrl, item.error]);

    const csv = [headers.map(escapeCSV).join(','), ...rows.map((row) => row.map(escapeCSV).join(','))].join('\n');

    return csv;
}

function saveReports(results, summary, output) {
    const dir = ensureReportDirectory(output);

    const timestamp = new Date().toISOString().replace(/[:.]/g, '-');

    const csvPath = path.join(dir, `report-${timestamp}.csv`);

    const jsonPath = path.join(dir, `report-${timestamp}.json`);

    fs.writeFileSync(csvPath, generateCSV(results));

    fs.writeFileSync(
        jsonPath,
        JSON.stringify(
            {
                generatedAt: new Date().toISOString(),
                summary,
                results,
            },
            null,
            2,
        ),
    );

    return {
        csvPath,
        jsonPath,
    };
}

function saveAuditReport(report, output) {
    const dir = ensureReportDirectory(output);
    const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
    const jsonPath = path.join(dir, `audit-${timestamp}.json`);
    fs.writeFileSync(jsonPath, JSON.stringify(report, null, 2));
    return { jsonPath };
}

module.exports = {
    saveReports,
    saveAuditReport,
};

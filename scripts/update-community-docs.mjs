import fs from 'node:fs';
const pkg=JSON.parse(fs.readFileSync('package.json'));pkg.scripts['test:db']='node scripts/test-database.mjs && node scripts/test-community-database.mjs';fs.writeFileSync('package.json',JSON.stringify(pkg,null,2)+'\n');
const manifest=JSON.parse(fs.readFileSync('public/manifest.webmanifest','utf8').replace(/^\uFEFF/,''));manifest.name='Hydroloo � Community Water Intelligence';manifest.description='Analyze water advisories, raise community concerns and track responses, with supporting filtration management.';fs.writeFileSync('public/manifest.webmanifest',JSON.stringify(manifest,null,2)+'\n');
let html=fs.readFileSync('index.html','utf8');html=html.replace('Hydroloo helps organizations manage filtration infrastructure, maintenance schedules, and water-quality records in one connected platform.','Hydroloo turns water advisories and community concerns into actionable, traceable participation workflows, supporting SDG Target 6.b.');fs.writeFileSync('index.html',html);
let readme=fs.readFileSync('README.md','utf8');readme=readme.replace('Smarter Water. Better Management.','Smarter Water. Stronger Communities.').replace('A React + TypeScript website and mobile-first Progressive Web App for filtration-system management.','A React + TypeScript website and mobile-first Progressive Web App for community water intelligence and supporting filtration-system management.').replace('no sensor telemetry, file/report uploads, notifications','no sensor telemetry, notifications');readme=readme.replace('## What works',`## Community water intelligence upgrade

- Water Advisories: JSON/CSV validation and preview, original IDs, repeat detection, analytical flags, charts, geographic breakdowns and CSV export.
- Community Action Centre: simulated requests with sequential status histories and responses, optional explicit infrastructure associations and participation analytics.
- Existing systems, maintenance, quality records, issues, responsive layout and PWA remain available.
- Start with [HOW_TO_UPLOAD_DATA.txt](HOW_TO_UPLOAD_DATA.txt) and the fictional sample_water_advisories.json in this directory.
- Import format: [public/advisory-data-dictionary.txt](public/advisory-data-dictionary.txt).
- Upgrade an existing database using only supabase/migrations/20261129070842_community_water_intelligence.sql. Do not rerun setup.sql or reset existing data.
- Deployment and test status for this upgrade: [docs/COMMUNITY-UPGRADE.md](docs/COMMUNITY-UPGRADE.md).

## What works`.replaceAll('','`'));
fs.writeFileSync('README.md',readme);

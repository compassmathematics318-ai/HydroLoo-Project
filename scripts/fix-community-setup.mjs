import fs from 'node:fs';
let s=fs.readFileSync('scripts/update-community-docs.mjs','utf8').replaceAll('\\\\`','');fs.writeFileSync('scripts/update-community-docs.mjs',s);
s=fs.readFileSync('tests/e2e/community.spec.ts','utf8').replace("const newTables=['water_advisories','community_requests','request_updates'];", "const newTables=['water_advisories','community_requests','request_updates','filtration_systems','maintenance_records','water_quality_records','issue_reports'];");fs.writeFileSync('tests/e2e/community.spec.ts',s);

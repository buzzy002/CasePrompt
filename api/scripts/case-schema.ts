// `npm run case:schema` (CASE-002): generates cases/case.schema.json, the JSON Schema
// used by editors, from the Zod schema. Never edit that file by hand.
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { CASE_SCHEMA_FILE, CASES_DIR } from '../src/cases/case-files.js';
import { caseJsonSchema } from '../src/cases/case.schema.js';

writeFileSync(join(CASES_DIR, CASE_SCHEMA_FILE), caseJsonSchema());
console.log(`cases/${CASE_SCHEMA_FILE} written.`);

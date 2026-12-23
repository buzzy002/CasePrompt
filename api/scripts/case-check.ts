// `npm run case:check -- <file...>` (CASE-030, CASE-031): validates case files without a
// database, every case file of cases/ by default. CI runs it on every Pull Request
// (CASE-032), before any Prisma client is generated: never import one here.
import { runCaseCheck } from '../src/cases/case-files.js';

process.exitCode = runCaseCheck(process.argv.slice(2));

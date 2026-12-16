# PayTakt — instructions for coding agents (Codex)

Scope: entire repository, unless a more specific nested AGENTS.md applies.

## Required reading
- Before any development task, read [docs/PAYTAKT_ROADMAP.md](docs/PAYTAKT_ROADMAP.md), README.md, package.json and relevant existing code/tests. The roadmap is the owner's recorded backlog and technical specification, not a command to implement everything automatically.
- Follow the user's explicit task and stage. If asked to continue the roadmap, identify the first unfinished stage and report its baseline. Do not mark tasks complete without evidence.
- User-facing reports in Ukrainian; preserve existing code conventions and supported localizations.

## Engineering rules
- Preserve existing features, financial semantics, user data, workspace isolation and backward compatibility. Inspect actual code/schema before making assumptions. Avoid unrelated refactors and unapproved architectural changes.
- Prioritize critical bugs, Firebase authorization and calculation correctness before redesign or features. Add regression tests for bugs and tests for new behavior. Use a shared calculation engine for salary, timer, statistics and widgets; distinguish estimates from confirmed amounts.
- Never bypass security by loosening Firestore Rules; test allowed and denied cases using isolated test data/emulators. Never expose secrets, tokens or personal financial data. Do not modify production data/rules, deploy or publish builds without explicit permission.
- UI: human-designed, coherent, restrained, distinctive; avoid generic AI-style visual patterns. Keep existing working navigation/theme options and approved behaviors unless owner requests changes. Test mobile/desktop, light/dark, accessibility and localization.
- Run available checks: npm run typecheck, npm test, npm run build; install dependencies using the lockfile if available. Run platform and emulator checks when relevant. Document failures or unavailable environments honestly; do not claim unrun checks passed.
- Work in small reviewable changes; report changed files, test results, open risks and migration/rollback implications. Update the roadmap checklist only when acceptance criteria have been verified.
- Do not implement roadmap features until the owner asks to start or continue implementation. Documentation alone does not authorize deployment.

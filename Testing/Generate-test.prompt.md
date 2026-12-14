---
mode: agent
tools: ['playwright/*', 'runCommands', 'editFiles', 'search']
---
Build or update a PROD-ready Playwright regression suite for MFE route `${input:mfePath}` (project/tag: `${input:mfeTag}`) at `${input:baseUrl}`.

**STRICT EXECUTION RULES:**
1. **Live Browser First:** Do NOT guess selectors from source code. You MUST use Playwright MCP tools (`browser_navigate`, `browser_snapshot`, `browser_evaluate`, `browser_click`, `browser_fill_form`, `browser_network_requests`) to explore the live running UI and capture real API endpoints before writing or editing tests.
2. **Locator Strategy (`test-data-id` First):** Our app uses `test-data-id` attributes (configured via `testIdAttribute: 'test-data-id'` in `playwright.config.ts`). Always prefer `page.getByTestId('<value>')` whenever an element or its parent wrapper has a `test-data-id` attribute. Fall back to `getByRole` / `getByLabel` only if no `test-data-id` exists.
3. **Idempotent Updates (Safe to Re-Run):** If `tests/${input:mfeTag}.spec.ts` already exists, read it first. Preserve existing passing tests, update selectors/assertions if UI behavior changed, add tests for new rules/features, and remove tests only for deprecated functionality.

---

### Phase 1: Load Rules & Inspect Existing Coverage
1. Read `specs/rules/${input:mfeTag}.rules.md` (if present) for app-specific business logic and cross-MFE side effects.
2. Check if `specs/${input:mfeTag}.md` and `tests/${input:mfeTag}.spec.ts` already exist so you know what is already covered vs. missing.

### Phase 2: Live Exploration & `test-data-id` Extraction via Playwright MCP
1. Call `browser_navigate` to open `${input:baseUrl}${input:mfePath}`.
2. Call `browser_snapshot` to inspect visible states AND run `browser_evaluate` to extract all `[test-data-id]` elements on the view (`Array.from(document.querySelectorAll('[test-data-id]')).map(el => ({ id: el.getAttribute('test-data-id'), tag: el.tagName, text: el.textContent?.trim().slice(0, 50) }))`).
3. Call `browser_network_requests` to record the API endpoints and payloads triggered.
4. Walk through every business rule and cross-MFE flow in `specs/rules/${input:mfeTag}.rules.md` using `browser_click` and `browser_fill_form` (e.g., completing an order in `/summary/order` and navigating to `/summary/monitor` to confirm it appears), extracting any newly revealed `[test-data-id]` attributes inside modals or secondary routes.

### Phase 3: Sync Test Plan & Generate/Update Code
1. Update `specs/${input:mfeTag}.md` with the complete state matrix (happy paths, rules, cross-MFE flows, boundaries, and mocked API error states).
2. Create or update `tests/${input:mfeTag}.spec.ts` using relative paths (`await page.goto('${input:mfePath}')`) and `page.getByTestId(...)`:
   - **App-Specific & Isolated Tests** (`{ tag: ['${input:mfeTag}', '@regression'] }`):
     - Every rule in `specs/rules/${input:mfeTag}.rules.md`.
     - Boundary/negative inputs (empty, invalid, max-length) and disabled states.
     - Network-mocked edge cases via `page.route()` using the real endpoints from Phase 2: empty response (`200` with empty list), slow response (`2000ms` delay -> loading state), and `403`/`500` errors (error banner without shell crash).
     - Assert zero uncaught runtime errors via `page.on('pageerror')`.
   - **Cross-MFE Integration Tests** (`{ tag: ['${input:mfeTag}', '@mfe-<affected-app>', '@e2e'] }`):
     - Dual-tag every cross-MFE flow so deploying either MFE triggers the test.
     - Use `expect.poll()` where backend/event propagation to the second MFE is asynchronous.

### Phase 4: Self-Verify & Eliminate Flakiness
1. Run `npx playwright test --project=${input:mfeTag} --repeat-each=3` via terminal.
2. If any test fails or flakes, inspect the failure, re-verify the live DOM via Playwright MCP if needed, fix the test, and re-run until all 3 consecutive runs pass 100%.

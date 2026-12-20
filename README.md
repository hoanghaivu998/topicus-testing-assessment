# JavaScript Playwright automation

A JavaScript (CommonJS) automation framework for the DemoQA Practice Form. It uses page objects, a scoped name-fields component, separate test data, a single target URL, and Playwright reports. [framework.md](framework.md) describes the UI assessment's architecture and conventions.

## Setup and run

Use Node.js 20 or newer and npm. The project pins `@playwright/test` to `1.65.2` in [package.json](package.json), with resolved dependencies in `package-lock.json`.

From the project directory:

```powershell
npm ci
npm run browsers:install
npm test
```

The suite runs against `https://demoqa.com/automation-practice-form` and requires internet access. Browser installation also requires a download.

| Command | Purpose |
| --- | --- |
| `npm ci` | Install dependencies from the lockfile |
| `npm run browsers:install` | Install the matching Chromium browser |
| `npm test` | Run the Chromium suite headlessly |
| `npm run test:smoke` | Run tests tagged `@smoke` in `ui-chromium` |
| `npm run test:headed` | Run with a visible browser |
| `npm run test:debug` | Run with Playwright Inspector |
| `npm run test:ui` | Open Playwright UI mode |
| `npm run test:list` | Check test discovery without launching a browser |
| `npm run report` | Open the HTML report |

## Test coverage and data

[tests/ui/practiceForm.spec.js](tests/ui/practiceForm.spec.js) contains two tests. Both use the `@practice-form` and `@smoke` tags, so the smoke command currently selects the entire suite. Each scenario uses named `test.step()` blocks in the report.

| Scenario | Checks |
| --- | --- |
| Happy flow: submits all practice form fields | City selection is disabled before a state is chosen; all fields and the picture are supplied; every confirmation-table value matches; the dialog can be dismissed. |
| Unhappy flow: shows a validation error when mobile is missing | All other fields and the picture are supplied; mobile is the only invalid input, is required, and has a missing-value validation message and visible error icon; the form stays visible and the confirmation dialog stays hidden. |

The shared [student fixture](tests/fixtures/student.json) supplies Hai Vu's details, including date of birth `1998-12-22`, subjects Maths and English, hobbies Sports and Reading, and state/city NCR and Delhi. Mobile is stored as a string to preserve its leading zero. The unhappy-flow test overrides it with an empty string.

The fixture's `picture` value is `HV-avatar.jpg`. Both tests resolve it relative to `tests/fixtures/`, where the image is stored, before passing it to the page object. All student-specific confirmation expectations come from the fixture, including the date of birth formatted with an English month and UTC handling. Changing `dateOfBirth` therefore updates both the input and its expected confirmation.

## Structure

```text
package.json                      Dependencies and npm scripts
package-lock.json                 Locked dependency versions
playwright.config.js              Runner, projects, timeouts, and reports
framework.md                      UI assessment architecture and conventions
src/
  test.js                         Central Playwright test/expect exports
  page/practiceFormPage.js         Complete form actions and confirmation dialog
  module/nameFields.js             Scoped name inputs and actions
tests/
  fixtures/
    student.json                  Shared registration scenario data
    HV-avatar.jpg                 Picture used by both scenarios
  ui/practiceForm.spec.js          Successful submission and missing-mobile scenarios
```

Keep navigation and screen behavior in page objects, reusable UI behavior in components, and scenario expectations in specs. Imports use relative paths so Node and Playwright share the same resolution rules.

## Page object usage

[PracticeFormPage](src/page/practiceFormPage.js) defines the form and confirmation-dialog locators directly. It composes [NameFields](src/module/nameFields.js), which exposes `practiceFormPage.name.fill({ firstName, lastName })`, as well as individual first-name and last-name locators.

For example, in a spec under `tests/ui/`:

```javascript
const path = require('node:path');
const { test, expect } = require('../../src/test');
const { PracticeFormPage } = require('../../src/page/practiceFormPage');
const student = require('../fixtures/student.json');

test('submits a student registration', async ({ page }) => {
  const practiceFormPage = new PracticeFormPage(page);
  await practiceFormPage.goto();
  await practiceFormPage.fillForm({
    ...student,
    picture: path.resolve(__dirname, '../fixtures', student.picture),
  });
  await practiceFormPage.submit();
  expect(await practiceFormPage.getSubmission()).toMatchObject({
    'Student Name': `${student.firstName} ${student.lastName}`,
    Picture: path.basename(student.picture),
  });
  await practiceFormPage.closeSubmission();
});
```

`fillForm()` accepts the keys in `tests/fixtures/student.json`. Its optional `picture` field accepts a file path or Playwright file payload; resolve fixture filenames before calling it. Birthdays use valid `YYYY-MM-DD` strings, and mobile numbers use strings. Only supplied fields change. Subjects and hobbies replace their current selections, and empty arrays clear them. A state must be selected before a city; `fillForm()` handles that order when both are supplied.

Individual actions include `selectGender()`, `setDateOfBirth()`, `addSubject()`, `removeSubject()`, `clearSubjects()`, `setSubjects()`, `setHobby()`, `setHobbies()`, `uploadPicture()`, `selectState()`, and `selectCity()`. Basic inputs expose Playwright locators such as `email`, `mobile`, and `currentAddress`. Pass `[]` to `uploadPicture()` to clear the file input.

`submit()` only clicks the button, allowing validation scenarios to inspect the form. `waitForSubmission()` waits for the dialog and its title, `getSubmission()` returns its table as a label/value object, and `submittedValue(label)` exposes an individual value locator. Scenario expectations stay in the test.

`closeSubmission()` dismisses the dialog with Escape and retains the entered values. This is the implementation's workaround for the DemoQA Close handler's `findDOMNode` error; `closeButton` remains exposed for testing that handler. Use `goto()` when you need a fresh form.

## Test isolation and runner settings

Each test uses Playwright's built-in isolated `page` fixture, constructs its own `PracticeFormPage`, and calls `goto()` in its first step. Playwright manages browser-context setup and teardown. The tests do not share a page or use `beforeAll`/`afterAll` hooks.

[playwright.config.js](playwright.config.js) discovers `*.spec.js` files in `tests/ui/` and defines one project, `ui-chromium`, using the Desktop Chrome device settings. It allows two workers with `fullyParallel: false`, so tests in the current spec run sequentially. Retries are disabled, and focused tests (`test.only`) are forbidden when CI mode is enabled.

The test timeout is 60 seconds, assertion and action timeouts are 10 seconds, and navigation timeout is 30 seconds.

## Target URL

[playwright.config.js](playwright.config.js) sets `use.baseURL` directly to `https://demoqa.com`. The page object navigates to `/automation-practice-form` relative to that URL. The assessment uses this single target, so setup only requires installing the dependencies and Chromium.

## Reports

The runner uses console list, HTML, and JUnit reporters:

| Output | Location or behavior |
| --- | --- |
| HTML report | `playwright-report/`; open with `npm run report` |
| JUnit results | `test-results/junit.xml` |
| Test artifacts | `test-results/artifacts/` |
| Screenshots | Captured only on failure |
| Traces | Retained only on failure |

Reports and generated artifacts are ignored by Git. HTML reports do not open automatically after a run.

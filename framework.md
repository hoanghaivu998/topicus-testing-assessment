# UI assessment framework

This repository uses JavaScript and Playwright to test the DemoQA Practice Form at `https://demoqa.com/automation-practice-form`. This guide covers the assessment's UI scenarios, page objects, fixture data, runner configuration, and reports.

The file references, examples, and runner settings below describe the implemented assessment framework.

## Scope and coverage

[tests/ui/practiceForm.spec.js](tests/ui/practiceForm.spec.js) contains two scenarios:

| Scenario | Expected behavior |
| --- | --- |
| Successful submission | City selection is disabled until a state is chosen. Complete all fields, upload the fixture picture, submit, verify every confirmation-table value, and dismiss the dialog. |
| Missing mobile number | Complete the other fields and upload the picture. Verify that mobile is the only invalid input, has a missing-value validation message and error icon, and blocks the confirmation dialog. |

Both scenarios use `@practice-form` and `@smoke` tags and named `test.step()` blocks. The smoke command therefore currently selects both tests.

## Technology and dependencies

The source, tests, and configuration use JavaScript with CommonJS (`require` and `module.exports`). JSDoc annotations document Playwright types without requiring a TypeScript build.

| Requirement | Version | Purpose |
| --- | --- | --- |
| Node.js | `>=20` | Runtime declared in `package.json` |
| `@playwright/test` | `1.65.2` | Browser automation, test isolation, assertions, and reports |

These are the runtime requirement and direct development dependency declared in [package.json](package.json). Use npm with [package-lock.json](package-lock.json) to install the locked dependencies. TypeScript, `tsx`, and path-alias tooling are not project dependencies.

## Structure and responsibilities

```text
package.json                      Dependencies and npm scripts
package-lock.json                 Locked dependencies
playwright.config.js              Chromium project, timeouts, and reports
src/
  test.js                         Re-exports Playwright test and expect
  page/practiceFormPage.js         Form locators, actions, and submission-table reads
  module/nameFields.js             Scoped first-name and last-name inputs
tests/
  fixtures/
    student.json                  Shared student input data
    HV-avatar.jpg                 Upload fixture
  ui/practiceForm.spec.js          Successful and invalid submission scenarios
```

- **Specs** own scenario steps and expected outcomes. They use fixture values and page-object actions.
- **Page objects** own locators, navigation, form interactions, and readiness checks. [PracticeFormPage](src/page/practiceFormPage.js) exposes actions such as `goto()`, `fillForm()`, `submit()`, and `getSubmission()`.
- **Components** scope a group of related controls. [NameFields](src/module/nameFields.js) groups the first-name and last-name inputs and is composed into the page object.
- **Fixtures** hold student input values and the uploaded image. They remain separate from UI interaction code.
- **Runner configuration** owns the browser project, timeouts, base URL, and report locations.

Imports use relative paths. Keep this structure limited to the behavior exercised by the two UI scenarios.

## Consistent test data

[tests/fixtures/student.json](tests/fixtures/student.json) is the source for submitted student values and their corresponding expected confirmation values. Keep mobile numbers as strings to preserve leading zeroes, dates as `YYYY-MM-DD`, and picture values as fixture filenames.

Create scenario-specific input objects with object spread rather than mutating the imported fixture. Both scenarios resolve the image relative to the fixture directory:

```javascript
const path = require('node:path');
const student = require('../fixtures/student.json');

const input = {
  ...student,
  picture: path.resolve(__dirname, '../fixtures', student.picture),
};

await practiceFormPage.fillForm(input);
```

The missing-mobile scenario explicitly overrides `mobile` with `''` in its input object. Fixed UI expectations, such as a required field or one invalid input, belong in the spec; student-specific expected values should come from the fixture.

### Fixture-derived date expectation

The successful-submission test formats `student.dateOfBirth` for the confirmation table inside its assertion step:

```javascript
const birthDate = new Date(`${student.dateOfBirth}T00:00:00Z`);
const monthName = new Intl.DateTimeFormat('en-US', {
  month: 'long',
  timeZone: 'UTC',
}).format(birthDate);
const day = String(birthDate.getUTCDate()).padStart(2, '0');
const expectedDateOfBirth =
  `${day} ${monthName},${birthDate.getUTCFullYear()}`;

expect(await practiceFormPage.getSubmission()).toEqual({
  'Student Name': `${student.firstName} ${student.lastName}`,
  'Student Email': student.email,
  Gender: student.gender,
  Mobile: student.mobile,
  'Date of Birth': expectedDateOfBirth,
  Subjects: student.subjects.join(', '),
  Hobbies: student.hobbies.join(', '),
  Picture: path.basename(student.picture),
  Address: student.currentAddress,
  'State and City': `${student.state} ${student.city}`,
});
```

The explicit English month and UTC handling make the expected display independent of the machine's locale and timezone. Changing the fixture date then changes both the form input and its expected confirmation without editing a second student-specific value.

## Single-target configuration

The assessment uses one target: `https://demoqa.com`. [playwright.config.js](playwright.config.js) sets `use.baseURL` directly to that URL, and the page object navigates to `/automation-practice-form` relative to it. Running the suite requires only the dependencies and Chromium installed by the commands below.

## Execution and isolation

[src/test.js](src/test.js) re-exports Playwright's built-in `test` and `expect`. Each test receives an isolated page and browser context, constructs its own page object, and navigates to the form. Playwright manages context setup and teardown.

The current runner settings are:

| Setting | Value |
| --- | --- |
| Discovery | `tests/ui/**/*.spec.js` |
| Project | `ui-chromium`, using Desktop Chrome settings |
| Workers | `2` |
| Fully parallel | `false`; tests in the current spec run sequentially |
| Retries | `0` |
| Test timeout | `60` seconds |
| Assertion / action timeout | `10` seconds |
| Navigation timeout | `30` seconds |

Prefer role, label, or placeholder locators where available and scope controls to the form or dialog. Use Playwright's automatic waiting and assertions for observable UI states. `submit()` only clicks the button so invalid submissions can be inspected; `getSubmission()` waits for the confirmation dialog before reading its table.

`closeSubmission()` currently uses Escape to dismiss the dialog because the site's Close handler throws a `findDOMNode` error. This verifies dialog dismissal through the keyboard; it does not verify the Close button's behavior.

## Running and reviewing results

From the repository root:

```powershell
npm ci
npm run browsers:install
npm test
```

The suite requires access to the DemoQA website. Browser installation downloads Chromium.

| Command | Purpose |
| --- | --- |
| `npm run test:list` | Check discovery without launching a browser |
| `npm run test:smoke` | Run the two currently tagged smoke tests |
| `npm run test:headed` | Run with a visible browser |
| `npm run test:debug` | Run with Playwright Inspector |
| `npm run test:ui` | Open Playwright UI mode |
| `npm run report` | Open the HTML report |

The runner produces console output, an HTML report in `playwright-report/`, and JUnit results in `test-results/junit.xml`. Failure screenshots and retained failure traces are stored under `test-results/artifacts/`. Generated reports and artifacts are ignored by Git.

# JavaScript Playwright automation

A basic framework based on the architecture in [framework.md](framework.md), adapted to JavaScript and DemoQA. It uses page objects, a scoped name-fields component, separate test data, environment configuration, and Playwright reports.

## Setup and run

Use Node.js 20 or newer and npm. From the project directory:

```powershell
npm ci
npm run browsers:install
npm test
```

The first test opens `https://demoqa.com/automation-practice-form`, enters `Hai` and `Vu` in the First Name and Last Name fields, and verifies both values. Edit `tests/fixtures/student.json` to change the name.

The second test fills every field, uploads the root-level `HV-avatar.jpg` file through `#uploadPicture`, submits the form, checks all confirmation values, and closes the dialog. The picture filename is configured in `tests/fixtures/student.json` and resolved relative to the project root.

The third test fills every field except mobile and attempts submission. It verifies that mobile is the only invalid input, has a missing-value validation error and a visible error icon, and that the confirmation dialog stays hidden. Both submission scenarios run with `npm run test:smoke`.

`PracticeFormPage` uses the selectors in `automation-practice-form_POM.txt`. It exposes all form controls and preserves `practiceFormPage.name.fill(student)` for the original scenario. To complete a registration:

```javascript
const practiceFormPage = new PracticeFormPage(page);
await practiceFormPage.goto();
await practiceFormPage.fillForm(student);
await practiceFormPage.submit();
const submitted = await practiceFormPage.getSubmission();
await expect(practiceFormPage.submittedValue('Student Name')).toHaveText('Hai Vu');
await practiceFormPage.closeSubmission();
```

`fillForm()` accepts the keys in `tests/fixtures/student.json` plus optional `picture` (a file path or Playwright file payload). Birthdays use `YYYY-MM-DD`; mobile numbers use strings. Only supplied fields change. Subjects and hobbies replace their current selections, and empty arrays clear them. Select a state before a city. For individual actions, use `selectGender()`, `setDateOfBirth()`, `addSubject()`, `removeSubject()`, `clearSubjects()`, `setSubjects()`, `setHobby()`, `setHobbies()`, `uploadPicture()`, `selectState()`, and `selectCity()`. Basic inputs expose Playwright locators such as `email`, `mobile`, and `currentAddress`.

`submit()` only clicks the button, allowing validation scenarios to inspect the form. `waitForSubmission()` and `getSubmission()` wait for the confirmation dialog; scenario expectations stay in the test.

`closeSubmission()` dismisses the dialog with Escape and retains the entered values. The live site's Close button currently throws `findDOMNode is not a function`; `closeButton` remains exposed for testing that behavior. Use `goto()` when you need a fresh form.

| Command | Purpose |
| --- | --- |
| `npm test` | Run the Chromium suite headlessly |
| `npm run test:smoke` | Run tests tagged `@smoke` |
| `npm run test:headed` | Run with a visible browser |
| `npm run test:debug` | Run with Playwright Inspector |
| `npm run test:ui` | Open Playwright UI mode |
| `npm run test:list` | Check test discovery without launching a browser |
| `npm run report` | Open the HTML report |

## Structure

```text
playwright.config.js              Runner, projects, timeouts, and reports
env.stage                         Default non-secret DemoQA settings
.env.example                      Optional local configuration example
src/
  config/environment.js           Validated environment configuration
  test.js                         Central Playwright test/expect exports
  page/practiceFormPage.js         Complete form actions and confirmation dialog
  module/nameFields.js             Scoped name inputs and actions
tests/
  fixtures/student.json           Full registration scenario data
  ui/practiceForm.spec.js          Name, successful submission, and missing-mobile scenarios
```

Keep navigation and screen behavior in page objects, reusable UI behavior in components, and scenario expectations in specs. Add helpers, API services, authentication, and journey orchestration when a scenario needs them. Imports use relative paths so Node and Playwright share the same resolution rules.

## Navigation in beforeAll

`tests/ui/practiceForm.spec.js` creates a browser context and page in `test.beforeAll`, constructs `PracticeFormPage`, and calls `goto()` in that hook. `test.afterAll` closes the context, including when setup or the test fails.

Playwright's built-in `page` and `context` fixtures belong to individual tests, so this suite creates its own page using the `browser` fixture. The suite runs serially because it shares that page. When adding independent tests, prefer Playwright's standard isolated `page` fixture; additional tests in this suite must reset any state they change.

## Environment settings

`ENVIRONMENT` defaults to `stage` and accepts `dev`, `int`, `stage`, and `prod`. Set it in the shell before startup. The loader reads `env.<environment>`, then optional `.env`, then shell/CI variables, with later values taking precedence. `BASE_URL` must be an absolute HTTP or HTTPS URL.

Only `env.stage` is supplied. For another environment, add its settings file or provide `BASE_URL` through `.env` or the shell:

```powershell
$env:ENVIRONMENT = 'dev'
$env:BASE_URL = 'https://demoqa.com'
npm test
```

Copy `.env.example` to `.env` for local overrides. Keep credentials in the ignored `.env` file or CI secrets.

## Reports

The runner writes the HTML report to `playwright-report/`, JUnit results to `test-results/junit.xml`, and failure screenshots and traces to `test-results/artifacts/`. Reports and generated artifacts are ignored by Git. Retries are disabled so a failed first attempt remains visible.

The test depends on the public DemoQA site and internet access.

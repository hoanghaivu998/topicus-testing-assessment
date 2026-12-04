const { test, expect } = require('../../src/test');
const { PracticeFormPage } = require('../../src/page/practiceFormPage');
const student = require('../fixtures/student.json');

test.describe('DemoQA practice form', { tag: ['@practice-form', '@smoke'] }, () => {
  // A suite-owned page allows navigation in beforeAll, as requested.
  test.describe.configure({ mode: 'serial' });

  let context;
  let practiceFormPage;

  test.beforeAll(async ({ browser }, testInfo) => {
    context = await browser.newContext({ baseURL: testInfo.project.use.baseURL });
    const page = await context.newPage();
    practiceFormPage = new PracticeFormPage(page);

    await practiceFormPage.goto();
  });

  test.afterAll(async () => {
    await context?.close();
  });

  test('fills the name fields', async () => {
    await test.step('Enter the student name', async () => {
      await practiceFormPage.name.fill(student);
    });

    await test.step('Verify both name fields', async () => {
      await expect(practiceFormPage.name.firstName).toHaveValue(student.firstName);
      await expect(practiceFormPage.name.lastName).toHaveValue(student.lastName);
    });
  });
});

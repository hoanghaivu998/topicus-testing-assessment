const path = require('node:path');
const { test, expect } = require('../../src/test');
const { PracticeFormPage } = require('../../src/page/practiceFormPage');
const student = require('../fixtures/student.json');

test('happy flow: submits all practice form fields', { tag: ['@practice-form', '@smoke'] }, async ({ page }) => {
  const practiceFormPage = new PracticeFormPage(page);
  await test.step('Step 1: Open the practice form and verify city selection is disabled before choosing a state', async () => {
    await practiceFormPage.goto();
    await expect(practiceFormPage.cityInput).toBeDisabled();
  });

  await test.step('Step 2: Complete all form fields with the student fixture and upload the student picture', async () => {
    await practiceFormPage.fillForm({
      ...student,
      picture: path.resolve(__dirname, '../fixtures', student.picture),
    });
  });
  await test.step('Step 3: Submit the completed practice form', async () => {
    await practiceFormPage.submit();
  });

  await test.step('Step 4: Verify the submission summary matches every submitted student field', async () => {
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
  });
  await test.step('Step 5: Close the submission summary', async () => {
    await practiceFormPage.closeSubmission();
  });
});

test('unhappy flow: shows a validation error when mobile is missing', { tag: ['@practice-form', '@smoke'] }, async ({ page }) => {
  const practiceFormPage = new PracticeFormPage(page);
  await test.step('Step 1: Open the practice form', async () => {
    await practiceFormPage.goto();
  });

  await test.step('Step 2: Complete the student details and upload a picture while leaving mobile empty', async () => {
    await practiceFormPage.fillForm({
      ...student,
      mobile: '',
      picture: path.resolve(__dirname, '../fixtures', student.picture),
    });
  });
  await test.step('Step 3: Submit the form without a mobile number to trigger validation', async () => {
    await practiceFormPage.submit();
  });

  await test.step('Step 4: Verify mobile is required, empty, and the only invalid input with a validation message', async () => {
    await expect(practiceFormPage.mobile).toBeEmpty();
    await expect(practiceFormPage.form).toHaveClass(/\bwas-validated\b/);
    await expect(practiceFormPage.form.locator('input:invalid')).toHaveCount(1);
    await expect(practiceFormPage.mobile).toHaveJSProperty('required', true);
    await expect.poll(() => practiceFormPage.mobile.evaluate(input => ({
      valueMissing: input.validity.valueMissing,
      validationMessage: input.validationMessage,
    }))).toEqual({
      valueMissing: true,
      validationMessage: expect.stringMatching(/\S/),
    });
  });
  await test.step('Step 5: Verify the mobile error icon is displayed and submission remains blocked', async () => {
    // DemoQA displays an error icon rather than an inline error message.
    await expect(practiceFormPage.mobile).toHaveCSS('background-image', /data:image\/svg\+xml/);
    await expect(practiceFormPage.form).toBeVisible();
    await expect(practiceFormPage.resultDialog).toBeHidden();
  });
});

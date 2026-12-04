const { expect } = require('@playwright/test');
const { NameFields } = require('../module/nameFields');

class PracticeFormPage {
  /** @param {import('@playwright/test').Page} page */
  constructor(page) {
    this.page = page;
    this.heading = page.getByRole('heading', { name: 'Practice Form', exact: true });
    this.form = page.locator('#userForm');
    this.name = new NameFields(this.form);
    this.firstName = this.name.firstName;
    this.lastName = this.name.lastName;
    this.email = this.form.locator('#userEmail');
    this.gender = this.form.locator('#genterWrapper');
    this.mobile = this.form.locator('#userNumber');
    this.dateOfBirth = this.form.locator('#dateOfBirthInput');
    this.datePicker = page.locator('.react-datepicker');
    this.birthMonth = this.datePicker.locator('.react-datepicker__month-select');
    this.birthYear = this.datePicker.locator('.react-datepicker__year-select');
    this.subjects = this.form.locator('#subjectsContainer');
    this.subjectsInput = this.subjects.locator('#subjectsInput');
    this.hobbies = this.form.locator('#hobbiesWrapper');
    this.picture = this.form.locator('#uploadPicture');
    this.currentAddress = this.form.locator('#currentAddress');
    this.state = this.form.locator('#state');
    this.stateInput = this.state.getByRole('combobox');
    this.city = this.form.locator('#city');
    // React Select omits the disabled city input from the accessibility tree.
    this.cityInput = this.city.locator('input[role="combobox"]');
    this.submitButton = this.form.getByRole('button', { name: 'Submit', exact: true });

    this.resultDialog = page.getByRole('dialog');
    this.resultTitle = this.resultDialog.locator('#example-modal-sizes-title-lg');
    this.resultRows = this.resultDialog.locator('tbody tr');
    this.closeButton = this.resultDialog.getByRole('button', { name: 'Close', exact: true });
  }

  async goto() {
    await this.page.goto('/automation-practice-form', { waitUntil: 'domcontentloaded' });
    await this.waitForReady();
  }

  async waitForReady() {
    await expect(this.heading).toBeVisible();
    await expect(this.form).toBeVisible();
    await expect(this.firstName).toBeEditable();
  }

  /** @param {'Male' | 'Female' | 'Other'} gender */
  async selectGender(gender) {
    await this.gender.getByRole('radio', { name: gender, exact: true }).check();
  }

  /** Select a calendar date supplied as YYYY-MM-DD, without timezone conversion. */
  async setDateOfBirth(date) {
    if (typeof date !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(date)) {
      throw new Error('dateOfBirth must use YYYY-MM-DD format.');
    }

    const [year, month, day] = date.split('-').map(Number);
    const parsed = new Date(`${date}T00:00:00Z`);
    if (parsed.getUTCFullYear() !== year || parsed.getUTCMonth() !== month - 1
      || parsed.getUTCDate() !== day) {
      throw new Error(`Invalid dateOfBirth: ${date}`);
    }

    await this.dateOfBirth.click();
    await this.birthYear.selectOption(String(year));
    await this.birthMonth.selectOption(String(month - 1));
    // Adjacent months may show the same day number in the calendar grid.
    await this.datePicker.locator(
      `.react-datepicker__day--${String(day).padStart(3, '0')}:not(.react-datepicker__day--outside-month)`,
    ).click();
    await expect(this.datePicker).toBeHidden();
  }

  async addSubject(subject) {
    await this.subjectsInput.fill(subject);
    await this.subjects.getByRole('option', { name: subject, exact: true }).click();
  }

  async removeSubject(subject) {
    await this.subjects.getByRole('button', { name: `Remove ${subject}`, exact: true }).click();
  }

  async clearSubjects() {
    await this.subjectsInput.fill('');
    const removeButtons = this.subjects.getByRole('button', { name: /^Remove / });
    while (await removeButtons.count()) {
      await removeButtons.first().click();
    }
    await this.subjectsInput.press('Escape');
  }

  /** Replace the selected subjects; an empty array clears them. */
  async setSubjects(subjects) {
    await this.clearSubjects();
    for (const subject of [...new Set(subjects)]) {
      await this.addSubject(subject);
    }
  }

  /** @param {'Sports' | 'Reading' | 'Music'} hobby */
  async setHobby(hobby, checked = true) {
    await this.hobbies.getByRole('checkbox', { name: hobby, exact: true }).setChecked(checked);
  }

  /** Replace the selected hobbies; an empty array clears them. */
  async setHobbies(hobbies) {
    const supported = ['Sports', 'Reading', 'Music'];
    for (const hobby of hobbies) {
      if (!supported.includes(hobby)) {
        throw new Error(`Unknown hobby: ${hobby}`);
      }
    }
    for (const hobby of supported) {
      await this.setHobby(hobby, hobbies.includes(hobby));
    }
  }

  /** Accepts a file path or Playwright file payload; pass [] to clear. */
  async uploadPicture(file) {
    await this.picture.setInputFiles(file);
  }

  async selectState(state) {
    await this.stateInput.fill(state);
    await this.state.getByRole('option', { name: state, exact: true }).click();
  }

  /** Select a state first: the city input is initially disabled. */
  async selectCity(city) {
    await expect(this.cityInput).toBeEnabled();
    await this.cityInput.fill(city);
    await this.city.getByRole('option', { name: city, exact: true }).click();
  }

  /**
   * Fill only supplied fields. Omitted fields retain their current values.
   * @param {object} student
   * @param {string} [student.firstName]
   * @param {string} [student.lastName]
   * @param {string} [student.email]
   * @param {'Male' | 'Female' | 'Other'} [student.gender]
   * @param {string} [student.mobile] Keep as a string to preserve leading zeroes.
   * @param {string} [student.dateOfBirth] YYYY-MM-DD
   * @param {string[]} [student.subjects]
   * @param {Array<'Sports' | 'Reading' | 'Music'>} [student.hobbies]
   * @param {Parameters<import('@playwright/test').Locator['setInputFiles']>[0]} [student.picture]
   * @param {string} [student.currentAddress]
   * @param {string} [student.state]
   * @param {string} [student.city]
   */
  async fillForm(student) {
    if (student.firstName !== undefined) await this.firstName.fill(student.firstName);
    if (student.lastName !== undefined) await this.lastName.fill(student.lastName);
    if (student.email !== undefined) await this.email.fill(student.email);
    if (student.gender !== undefined) await this.selectGender(student.gender);
    if (student.mobile !== undefined) await this.mobile.fill(student.mobile);
    if (student.dateOfBirth !== undefined) await this.setDateOfBirth(student.dateOfBirth);
    if (student.subjects !== undefined) await this.setSubjects(student.subjects);
    if (student.hobbies !== undefined) await this.setHobbies(student.hobbies);
    if (student.picture !== undefined) await this.uploadPicture(student.picture);
    if (student.currentAddress !== undefined) await this.currentAddress.fill(student.currentAddress);
    if (student.state !== undefined) await this.selectState(student.state);
    if (student.city !== undefined) await this.selectCity(student.city);
  }

  // Does not wait for a result so specs can also exercise invalid submissions.
  async submit() {
    await this.submitButton.click();
  }

  async waitForSubmission() {
    await expect(this.resultDialog).toBeVisible();
    await expect(this.resultTitle).toHaveText('Thanks for submitting the form');
  }

  /** Return the value cell for an exact confirmation-table label. */
  submittedValue(label) {
    return this.resultRows.filter({
      has: this.page.getByRole('cell', { name: label, exact: true }),
    }).getByRole('cell').nth(1);
  }

  /** Read the confirmation table as { 'Student Name': 'Hai Vu', ... }. */
  async getSubmission() {
    await this.waitForSubmission();
    return this.resultRows.evaluateAll(rows => Object.fromEntries(rows.map(row => {
      const cells = row.querySelectorAll('td');
      return [cells[0].textContent.trim(), cells[1].textContent.trim()];
    })));
  }

  /** Dismiss via Escape; this leaves the entered form values intact. */
  async closeSubmission() {
    // The live site's Close handler throws because React.findDOMNode is unavailable.
    // Keep closeButton exposed for scenarios that specifically test that handler.
    await this.resultDialog.press('Escape');
    await expect(this.resultDialog).toBeHidden();
  }
}

module.exports = { PracticeFormPage };

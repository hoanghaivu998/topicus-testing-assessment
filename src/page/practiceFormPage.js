const { expect } = require('@playwright/test');
const { NameFields } = require('../module/nameFields');

class PracticeFormPage {
  constructor(page) {
    this.page = page;
    this.heading = page.getByRole('heading', { name: 'Practice Form', exact: true });
    this.form = page.locator('#userForm');
    this.name = new NameFields(this.form);
  }

  async goto() {
    await this.page.goto('/automation-practice-form', { waitUntil: 'domcontentloaded' });
    await expect(this.heading).toBeVisible();
    await expect(this.form).toBeVisible();
  }
}

module.exports = { PracticeFormPage };

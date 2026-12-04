class NameFields {
  constructor(root) {
    this.firstName = root.getByPlaceholder('First Name', { exact: true });
    this.lastName = root.getByPlaceholder('Last Name', { exact: true });
  }

  async fill({ firstName, lastName }) {
    await this.firstName.fill(firstName);
    await this.lastName.fill(lastName);
  }
}

module.exports = { NameFields };

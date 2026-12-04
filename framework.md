# Automation framework: architecture and reuse guide

This guide describes a reusable Playwright and TypeScript automation architecture derived from the reviewed project. Application, vendor, service, and integration names have been generalized for use in new projects.

Paths, environment variables, integration identifiers, and commands below use generic example names. They describe the proposed structure of a new project and may differ from the original repository. Adapt them to your application; they are not links to renamed source files.

## Contents

1. [Technology and dependencies](#1-technology-and-dependencies)
2. [Source structure and responsibilities](#2-source-structure-and-responsibilities)
3. [Page Object Model and UI modules](#3-page-object-model-and-ui-modules)
4. [Runner, fixtures, and authentication](#4-runner-fixtures-and-authentication)
5. [Environment and market configuration](#5-environment-and-market-configuration)
6. [Helpers and utilities reference](#6-helpers-and-utilities-reference)
7. [API service layer](#7-api-service-layer)
8. [Test data and test composition](#8-test-data-and-test-composition)
9. [Running this repository](#9-running-this-repository)
10. [Starting a new project](#10-starting-a-new-project)
11. [Reporting, CI, and optional tooling](#11-reporting-ci-and-optional-tooling)
12. [Reuse limitations and migration checklist](#12-reuse-limitations-and-migration-checklist)

## 1. Technology and dependencies

The framework supports browser tests, API tests, and combined API/UI journeys. Playwright runs the tests directly; there is no Cucumber layer, dependency injection container, shared `BasePage`, or generic base API client.

Core package versions below reflect the reviewed baseline. Integration adapter names are illustrative placeholders, not package-install recommendations. Choose actual adapters for your target services.

| Dependency | Resolved version | Role | Reuse guidance |
| --- | --- | --- | --- |
| `@playwright/test` | `1.57.0` | Browser automation, API request contexts, fixtures, asexternalSystemons, reporting | Core dependency |
| `typescript` | `5.9.3` | Type checking and TypeScript configuration | Core dependency; Playwright runs TypeScript without a separate build |
| `@types/node` | See lockfile | Node APIs used by configuration, helpers, and scripts | Match the chosen Node runtime |
| `dotenv` | `16.4.7` | Environment-file parsing/loading | Useful when retaining the environment layers |
| `tsx` | `4.20.6` | Execute standalone TypeScript scripts | Needed for the repository's TypeScript npm scripts |
| `tsconfig-paths` | `4.2.0` | Runtime alias registration outside Playwright | Needed by entry points that register it; TypeScript `paths` alone does not configure every runtime |
| `@faker-js/faker` | `9.9.0` | Generated customer and other test values | Optional for a minimal starter |
| `lodash` | `4.17.21` | Payload merging and matching | Required by copied services/helpers that import it |
| `uuid` | `11.1.0` | Generated identifiers | Required by copied lead/data services that import it |
| `date-fns` | `4.1.0` | Date operations in application flows | Add when a reused flow needs it |
| `ts-morph` | `27.0.2` | Source inspection and generated object catalog | Optional tooling |
| `optional-test-management-adapter` | `1.2.0` | Declared test-management integration dependency | Review actual imports before carrying it forward; custom TestManagement code lives under `src/services/test-management/` |

TypeScript currently targets ES2021, uses CommonJS and Node module resolution, enables JSON imports, and sets `strict: false`. A new project can adopt stricter typing incrementally. The package has no Node `engines` declaration; CI selects `lts/*`, so pin a compatible runtime explicitly when creating a new project.

## 2. Source structure and responsibilities

```text
.
|-- playwright.config.ts                  Main Application/UI/API/UAT configuration
|-- playwright.storefront.config.ts   Storefront configuration
|-- tsconfig.json                         Compiler settings and aliases
|-- env.<environment>                     Shared environment settings
|-- env.<environment>.<market>            Market and tenant overlays
|-- .env                                 Local overrides and secrets; ignored by Git
|-- src/
|   |-- config/environment.ts            Loads and validates environment selection
|   |-- global-setup.ts                  Browser login and saved authentication
|   |-- test.ts                          Extended Playwright test and fixtures
|   |-- page/                            Pages, views, dialogs, external applications
|   |-- module/                          UI modules and scoped components
|   |   |-- component.ts                 Shared component base class
|   |   |-- dealCalculator/              Pricing, finance, tax, summary components
|   |   `-- appraisal/                   Appraisal subfeatures
|   |-- helper/                          UI helpers, data setup, files, calculations
|   |   `-- marketData/                  Market registry, types, and sample data
|   |-- services/                        Backend and reporting integrations
|   |   |-- platform/                     Customers, enquiries, appraisals, identity
|   |   |-- commerce/                         Gateway, inventory, transactions, finance
|   |   |-- payments/                         Direct tax API
|   |   `-- test-management/                      Test-management integration
|   `-- variant/                         Interchangeable journey strategies
|       |-- lead-source/
|       |-- vehicle-type/
|       `-- deal-type/
|-- tests/
|   |-- fixtures/                        JSON payload templates
|   |-- api/                             API specs and some suite-local clients
|   |-- ui/
|   |   |-- application/
|   |   |   |-- criticalPaths/           Full customer journeys
|   |   |   |-- module/                  Feature-focused specs and shared support
|   |   |   |-- seeds/                   Seed and diagnostic specs
|   |   |   `-- smoke/prod/              Production smoke checks
|   |   |-- storefront/              Public storefront specs
|   |   `-- module/compliance/                  Compliance journey specs
|   `-- uat/                             Separate acceptance suite and support code
|-- test-data/registry.json               Named, persistent domain test-data catalog
|-- scripts/                             Maintenance, validation, selection, reports
|-- specs/                               Business scenarios and API/UI mappings
|-- docs/                                Supporting integration documentation
|-- .claude/                             Agent instructions, catalog, impact map
`-- .github/                             CI workflows and notification action
```

The main dependency flow is:

```mermaid
flowchart TD
    Specs[Test specifications] --> Pages[Page objects]
    Specs --> Setup[Data setup helpers]
    Specs --> Journeys[Journey and variant orchestration]
    Journeys --> Pages
    Journeys --> Setup
    Pages --> Modules[UI modules and components]
    Pages --> Helpers[Shared UI and value helpers]
    Modules --> Helpers
    Setup --> Services[API services]
    Services --> Backends[Application backends]
```

| Layer | Owns | Placement rule for a new project |
| --- | --- | --- |
| Spec | Scenario intent, setup selection, expected business outcome, tags, steps | Keep scenario-specific decisions here |
| Page | One screen/view's navigation, locators, actions, and readiness checks | Put route-specific behavior here |
| Module/component | A feature or bounded region used by one or more pages | Put reusable UI behavior here |
| Helper | Repeated mechanics, conversion, synchronization, data orchestration | Keep application rules out of otherwise generic utilities |
| API service | Endpoint paths, authentication, headers, serialization, response handling | Keep HTTP details out of page objects and specs where practical |
| Variant/journey | Interchangeable paths through a common business workflow | Add after multiple journeys share a stable sequence |
| Configuration | Environment choice, runtime settings, projects, artifact locations | Load before creating objects that read environment variables |

These boundaries describe the intended organization. Some existing specs contain direct locators, and some pages contain API logic. Treat those as migration work when extracting reusable code.

### Import aliases

The actual mappings in `tsconfig.json` are:

| Alias | Target |
| --- | --- |
| `@test` | `src/test.ts` |
| `@page/*` | `src/page/*` |
| `@module/*` | `src/module/*` |
| `@helper/*` | `src/helper/*` |
| `@services/*` | `src/services/*` |
| `@uat/*` | `tests/uat/support/*` |
| `@dcalc/*` | `tests/ui/application/module/dealCalculator/support/*` |
| `@config` | `playwright.config.ts` |
| `@utils/*` | `src/utils/*`, but this directory does **not** exist in this checkout |

General utilities currently live in `src/helper/`. Do not assume a separate utilities package exists because the alias is declared. Variant imports currently use `src/variant/...`; add a dedicated alias in a new project if it helps.

## 3. Page Object Model and UI modules

### Pages

Most page classes accept a Playwright `Page` in the constructor and expose methods named after user actions or visible outcomes. There is no common page superclass to copy.

Representative source files:

| Area | Examples | Responsibilities |
| --- | --- | --- |
| Customer | `src/page/customer/customerCreate.ts`, `src/page/customer/customerDetail.ts` | Creation forms, customer details, preferences, customer enquiries |
| Leads/enquiries | `src/page/lead/leadListing.ts`, `src/page/enquiry/enquiryListing.ts`, `src/page/enquiry/enquiryDetail.ts` | Search, open, and inspect leads/enquiries |
| Quotes/payments | `src/page/quote.ts`, `src/page/offer/offerListing.ts`, `src/page/offer/payment.ts` | Quote tabs, products, orders, payment flows |
| Appraisal | `src/page/appraisal/appraisalListing.ts`, `src/page/appraisal/appraisalDetail.ts` | Vehicle lookup, creation, appraisal completion |
| Booking | `src/page/booking/bookAppointmentDialog.ts`, `src/page/booking/bookTestDriveDialog.ts`, `src/page/testDrive/testDriveDiary.ts` | Booking dialogs, inspections, diary interactions |
| Vehicle configuration | `src/page/ncc/nccConfigurationPage.ts`, `src/page/ncc/nccQuoteSummaryPage.ts` | Configuration and quote summary screens |
| Storefront | `src/page/storefront/vehicleDetail.ts`, `src/page/storefront/configurator.ts`, `src/page/storefront/checkout.ts` | Public vehicle selection, configuration, basket, checkout |
| External sites | `src/page/external/partnerLeads.ts`, `src/page/external/partnerSite.ts`, `src/page/external/siteFinance.ts` | Journeys crossing application boundaries |

A page method can include local readiness asexternalSystemons, such as `assertNewCustomerHeadingText()`, while a spec or workflow owns the broader expected outcome. Existing pages usually construct helpers themselves; automatic injection of every page object is not currently implemented.

### Modules and components

`src/module/component.ts` is a reusable base for a **bounded UI region**, with:

- `page` and `root` references, `getRoot()`, and `scrollIntoView()`.
- Scoped `$()`, `getByRole()`, `getByTestId()`, and `getByText()` queries.
- `waitForReady({ state, timeout })`.
- `Component.byTestId()` and `Component.bySelector()` factories.

Deal-calculator classes extend this base: `CalculatorComponent`, `DiscountsComponent`, `FinanceComponent`, `TaxComponent`, `TradeInComponent`, `SummaryComponent`, `PurchaseTypeComponent`, `ProfitabilityComponent`, and `CommissionComponent`. For example, `src/module/dealCalculator/calculator.ts` locates its section from a heading, scopes reads to it, and returns a typed `CalculatorState`.

Other modules, such as `src/module/agent.ts`, `src/module/enterprise.ts`, `src/module/profile.ts`, and appraisal submodules, are standalone classes. The framework does not require every module to inherit from `Component`.

### Conventions to carry forward

1. Define locators and UI mechanics in pages/components. Specs should express the scenario using those methods.
2. Prefer role, label, and stable test-ID locators. Scope repeated labels to the relevant dialog, table, or section.
3. Give methods observable completion conditions: a heading appears, a dialog closes, or a saved value changes.
4. Use composition: a page can contain several modules and share helpers without inheriting a large `BasePage`.
5. Return domain values or typed state for calculations; assert business expectations in the scenario or a dedicated oracle.
6. Document side effects. A method that creates an order, changes tenant, or rewrites backend state needs a clear contract.

## 4. Runner, fixtures, and authentication

### Playwright projects

`playwright.config.ts` defines these projects:

| Project | Test location | Important behavior |
| --- | --- | --- |
| `critical-paths` | `tests/ui/application/criticalPaths` | Chromium, 10-minute test timeout; one retry in CI |
| `ui-chromium` | `tests/ui` | Excludes critical paths and Storefront; includes seeds, diagnostics, and the production-smoke folder |
| `uat` | `tests/uat` | Chromium, 10-minute timeout, no retries |
| `api` | `tests/api` | API-oriented settings; selecting this project alone does not bypass global setup |
| `prod` | `tests/ui/application/smoke/prod` | Dedicated production base URL, explicit login in current smoke spec |
| `storefront` | `tests/ui/storefront` | Defined in `playwright.storefront.config.ts`; disables Application global setup |

Default settings are four workers locally and six when `CI === "true"`; `fullyParallel: false` still allows separate files to run concurrently. The standard test timeout is 300 seconds, asexternalSystemon timeout 120 seconds, action timeout 60 seconds, and navigation timeout 120 seconds. Retries are zero except for the critical-path CI override.

A bare `playwright test` selects all projects in the chosen config. The `uat` project's comment about explicit selection is not an execution guard, and production smoke is also discoverable through `ui-chromium`. Use project **and** path/tag filters to choose the intended suite.

### Execution lifecycle

1. The configuration imports `src/config/environment.ts`.
2. Global setup skips login only when `TEST_SUITE=api` or `TEST_SUITE=prod`.
3. Otherwise, setup reuses valid local authentication or logs in for each configured worker.
4. Specs importing `test` from `@test` use the extended fixtures in `src/test.ts`.
5. Each test receives a fresh page/context, normally initialized from that worker's authentication file.
6. The extended page fixture registers the default vehicle-availability route override.
7. After a failed test it attaches diagnostic information; after each test its context closes and an automatic fixture releases held valuation locks.

### Browser authentication

`src/global-setup.ts` logs in with `AgentModule`, dismisses cookie/notification banners, selects enterprise/store, sets English, and saves browser storage state.

| File | Purpose |
| --- | --- |
| `auth-state-<market>.json` | Local cache and fallback, copied from worker zero after a fresh login |
| `auth-state-<market>-worker-<index>.json` | Worker authentication state |

Local reuse requires a base file no older than **30 minutes**, valid expected session cookies, and no `FORCE_LOGIN=true`. CI always performs fresh login. Login concurrency is capped at two; each worker login has up to three attempts.

On a local cache hit, setup copies the **same saved session** to all worker files. Separate files therefore do not always mean separate server sessions. Authentication filenames include the market, but omit environment, base URL, and tenant. Force login when switching those values.

`src/helper/authGuard.ts` handles detected login redirects and some expired-session states, saves refreshed authentication to the current worker file, and retries an authenticated 404 up to six times at five-second intervals. It is Application-specific. It can return after persistent 404 retries, so the calling page/spec still needs a readiness asexternalSystemon.

### Extended test behavior

UI specs normally import:

```typescript
import { test, expect } from "@test";
```

The extension re-exports Playwright APIs and adds:

| Fixture/function | Behavior |
| --- | --- |
| `workerAuthState` | Worker-scoped path lookup, falling back to the market base file or an empty path |
| `getWorkerAuthFile()` | Returns the selected path for authentication recovery |
| `mockVehicleSearchApi` | Option fixture, default `true` |
| `mockVehicleAvailability(page)` | Fetches matching `/api/vehicles` responses and rewrites returned status values to `AVAILABLE` |
| `releaseValuationHashLocks` | Automatic teardown that releases filesystem locks, without deleting business records |
| Extended `page` | Creates/closes its own context and attaches failure URL, rendered correlation ID, and optional `GITHUB_RUN_URL` |

Disable the route override for a test that validates actual inventory status:

```typescript
test.use({ mockVehicleSearchApi: false });
```

This disables only that fixture's override. A workflow such as `CriticalPathJourney.run()` can register another override itself.

The custom `page` fixture creates a context through `browser.newContext()` instead of using Playwright's `context` fixture. Consequently, using both `{ page, context }` does not imply `context === page.context()`. An existing worker-auth file also explicitly takes precedence over a `test.use({ storageState: ... })` value in that page creation call. This matters for anonymous storefront tests. In a new framework, prefer overriding `storageState` and decorating the standard page fixture, so runner context and artifact handling stay consistent.

## 5. Environment and market configuration

`src/config/environment.ts` selects `ENVIRONMENT` (default `stage`) and `MARKET` (default `ca`) before reading files. Supported markets are derived from `src/helper/marketData/index.ts`: currently `ca` and `uk`.

Loading order is:

```text
env.<environment>
    -> env.<environment>.<market>
        -> .env
```

Every load uses `override: true`. Later files replace earlier values **and can replace values already supplied by the shell or CI**. The matching market overlay must exist. The recognized environment names are `dev`, `int`, `stage`, and `prod`; an unknown environment falls back to `.env` and consequently attempts a `.env.<market>` overlay. Set the selectors in the shell/CI before startup; putting them only in `.env` is too late for file selection and can make later code observe inconsistent selectors.

| Configuration group | Representative variable names |
| --- | --- |
| Execution selectors | `ENVIRONMENT`, `MARKET`, `TEST_SUITE`, `CI`, `FORCE_LOGIN` |
| Application URLs | `APP_BASE_URL`, `APP_PROD_BASE_URL`, `STOREFRONT_BASE_URL`, `PARTNER_LEADS_URL`, `PARTNER_SITE_URL` |
| Browser login | `APP_USERNAME`, `APP_PWD`, `PARTNER_LEADS_USERNAME`, `PARTNER_LEADS_PWD` |
| Tenant selection | `TENANT_ENTERPRISE_NAME`, `TENANT_ENTERPRISE_ID`, `TENANT_STORE_NAME`, `TENANT_STORE_ID`, `EMPLOYEE_ID` |
| Platform APIs | `IDENTITY_URL`, `ADC_AUTH_CLIENT_ID`, `ADC_AUTH_CLIENT_SECRET`, `ENQUIRY_DOMAIN_SERVICE_URL`, `DATA_ACCESS_SERVICE_URL`, `CUSTOMER_DOMAIN_SERVICE_URL`, `CUSTOMER_VEHICLE_DOMAIN_SERVICE_URL` |
| COMMERCE/gateway APIs | `COMMERCE_AUTH_URL`, `COMMERCE_AUTH_KEY`, `COMMERCE_AUTH_SECRET`, `TENANT_GATEWAY_URL`, `TENANT_GATEWAY_CONTEXT`, `CHECKOUT_API_KEY`, `CHECKOUT_API_SECRET`, `TRANSACTION_API_SERVICE_URL` |
| Vehicle search/tax | `SEARCH_UUID`, `SEARCH_TOKEN`, `SEARCH_CONTEXT`, `DEFAULT_TAX_DOMAIN` |
| Direct finance API | `FINANCE_API_URL`, `FINANCE_CLIENT_TOKEN`, `FINANCE_GROUP_HASH`, `FINANCE_FRANCHISE_HASH`, `FINANCE_LOCATION_HASH`, `FINANCE_LOCALE` |
| Optional direct tax API | `PAYMENTS_TAX_BASE_URL`, `PAYMENTS_TAX_GROUP_SOFTWARE_HASH`, `PAYMENTS_TRANSACTION_API_USERNAME`, `PAYMENTS_TRANSACTION_API_PASSWORD` |
| Optional test management | `TEST_MANAGEMENT_REPORTING_ENABLED`, `TEST_MANAGEMENT_AUTH_TOKEN`, `TEST_MANAGEMENT_TESTCYCLE_FOLDER_ID`, `UAT_TEST_MANAGEMENT` |

This is a group reference, not a complete required-variable schema. The standalone API journey has additional variables such as `IDENTITY_URL_CLIENT_ID`, `IDENTITY_URL_CLIENT_SECRET`, and `API_TESTS_*`; check the selected client's constructor. `FixtureHelper` eagerly constructs multiple services, so even one helper operation can require credentials for other initialized services.

For a new project, retain the layering idea while validating supported environments and required values explicitly. Prefer CI/shell variables to take final precedence. Commit placeholder configuration and a secrets example file, and keep actual credentials and authentication states out of Git.

### Adding a market

1. Create the market data module using `src/helper/marketData/types.ts`.
2. Add it to the `MARKETS` registry in `src/helper/marketData/index.ts`.
3. Create an overlay for **each environment the market will run against**.
4. Supply tenant/store identifiers and realistic address, phone, currency, tax-domain, and stable inventory data.
5. Apply market tags and CI selection filters where behavior differs.

Tags such as `@allMarkets`, `@ca`, and `@uk` are metadata. The config does not automatically filter tests by `MARKET`; commands/workflows must apply the appropriate `--grep` or `--grep-invert` filters. A `prod` UK overlay is absent in this checkout.

## 6. Helpers and utilities reference

Reuse classification: **general** means the pattern is broadly applicable; **adapt** means the current implementation knows the application UI or storage layout; **domain** means its behavior belongs to automotive retail or this organization's integrations. Even general helpers need review before copying.

| Source | Main exports/capabilities | Reuse |
| --- | --- | --- |
| `src/helper/form.ts` | `FormHelper`: labeled inputs, dropdowns/comboboxes, checkboxes, toggles, switches, file upload, date controls | Adapt; current behavior includes Radix and application-specific controls |
| `src/helper/ui.ts` | `UIHelper`: actions, tabs, accordions, tables, row values; `safeClick`, `clickScrollCenter`, notification-banner handling, edit-mode handling | Adapt; split generic operations from banners and pricing screens |
| `src/helper/wait.ts` | `waitForAnyVisible`, `waitForAny`, `waitForVisible`, `waitForTextVisible`, `waitForUi`, `waitForContentUpdateComplete` | General/adapt; see synchronization notes below |
| `src/helper/dialog.ts` | `DialogHelper.clearOpenDialogs()` using Escape, Close, or a fallback body click | Adapt to the application's overlay semantics |
| `src/helper/sidebar.ts` | `SidebarHelper`: open/close navigation and dismiss overlays | Adapt |
| `src/helper/primaryNavigation.ts` | `PrimaryNavigationHelper`: dashboard, leads, enquiries, customer creation | Adapt |
| `src/helper/listing.ts` | `ListingHelper.assertListingPageLoads(url, headingText)` | General pattern with application-specific expectations |
| `src/helper/currency.ts` | `formatPrice`, `numericPrice`, `extractMoneyValues`, `extractLabeledAmount`, `extractNthMoney` | General with locale limitations; numeric parsing strips formatting rather than fully parsing international numbers |
| `src/helper/file.ts` | `resolveProjectPath`, `loadProjectJson`, `readProjectFile`, `writeProjectFile` | General; uses `process.cwd()`, and JSON loading uses Node's cached `require()` |
| `src/helper/storage.ts` | `StorageHelper`: JSON persistence and legacy price accumulation | Adapt; shared files need isolation and price paths need correction before reuse |
| `src/helper/session.ts` | `SessionHelper.ensureEntities`, `getOrCreateByKey`, `cleanupSession`; `clearTenantCookies` | Adapt; caches business entities under `data/session/`, separate from login storage state |
| `src/helper/authGuard.ts` | `ensureAuthenticated`: Application session recovery and temporary-404 retries | Adapt |
| `src/helper/fixture.ts` | `FixtureHelper`: customer/enquiry/offer/appraisal setup, data reads, domain mutations, bulk-maintenance operations | Domain; reuse its facade pattern, replace its services/payloads |
| `src/helper/marketData/index.ts` | `getCurrentMarket`, `getCurrentMarketData`, registry and supported-market type | General registry pattern; replace data and domain fields |
| `src/helper/store-seed.ts` | `StoreSeedHelper`: switch tenant/store and create data in that scope | Domain/adapt |
| `src/helper/criticalPathJourney.ts` | `CriticalPathJourney`: shared lead-to-payment workflow | Domain; reuse the strategy-composition approach |
| `src/helper/dealCalculator.ts` | Price/finance breakdown dialogs, value reads, and consistency checks | Domain |
| `src/helper/financeOracle-helpers.ts` | Finance controls, trade-in assignment, amortization and payment-frequency helpers | Domain; overlaps some breakdown helpers |
| `src/helper/financeOracleCalculator.ts` | Typed finance/lease inputs and `financeOracleCalculate` reference calculations | Domain; requires its own business-rule validation |
| `src/helper/financeOracleMapping.ts` | `shDealToFinanceOracle` and interfaces mapping application data to calculator inputs | Domain adapter |
| `src/helper/financeOracleOracle.ts` | `assertFinanceOracle`, `assertLeaseOracle`, lease payment rounding | Domain asexternalSystemons |
| `src/helper/financeOracleTolerance.ts` | `toCents`, `centsApart`, `withinTolerance`, `expectCentMatch` | General money-comparison pattern; default tolerance is zero after cent rounding |
| `src/helper/financeOracleReplay.ts` | Load captured scenarios, map inputs, calculate expected finance results | Domain; depends on UAT fixture files |
| `src/helper/valuationHashLock.ts` | Track/release held trade-in valuation locks in the OS temporary directory | Domain; lock pattern applies within one host |
| `src/helper/compliance.ts` | Tenant switching, compliance-frame interaction, quote and compliance journeys | Domain; includes integration-specific assumptions |

### Synchronization and interaction notes

- Prefer a specific expected state or response over a fixed delay. Application has persistent network activity, so a global `networkidle` wait is not a reliable completion signal.
- `waitForUi()` makes best-effort load/idle waits and dismisses notifications. It does not prove a particular save or recalculation succeeded.
- `waitForContentUpdateComplete()` requires an observed change followed by stability. It can time out if the content was already stable before observation began.
- `safeClick()` eventually uses DOM clicks and forced interactions; `clickScrollCenter()` also dispatches a DOM click. These can bypass normal interaction checks. Use them only when that behavior is appropriate for the scenario.
- `selectComboboxOption()` can choose the first available option if preferred labels are absent. A test of a particular option needs an exact selection and asexternalSystemon.
- `FINANCE_ORACLE_ORACLE_TOLERANCE`, when provided, is in dollars. The default compares rounded whole cents with no additional slack.

## 7. API service layer

Services encapsulate backend details and support both API tests and UI preconditions. Most shared services use native `fetch`; the suite-local clients under `tests/api/services/` use Playwright request contexts. There is no common base service covering every integration.

| Source area | Responsibility | Authentication/transport |
| --- | --- | --- |
| `src/services/platform/auth-service.ts` | Obtain identity tokens for a service audience | OAuth client credentials against `IDENTITY_URL` |
| `src/services/platform/digital-integration-hub-service.ts` | Customer data, enquiries, offers, privacy agreements, maintenance operations | Identity token plus enterprise/store context |
| `src/services/platform/enquiry-domain-service.ts` | Lead ingestion and enquiry/company associations | Audience-specific identity token; webhook/payload templates |
| `src/services/platform/customer-vehicle-service.ts` | Appraisals, statuses, inspection reports | Customer-vehicle audience token |
| `src/services/platform/customer-domain-service.ts` | Companies and customer/company associations | Customer-domain integration |
| `src/services/commerce/auth-service.ts` | Obtain COMMERCE JWTs | Key/secret and audience sent to `/api/jwt` |
| `src/services/commerce/tenant-gateway.ts` | Gateway requests, tenant headers, serialization, response/error handling | `x-EnterpriseId`, `x-StoreId`, `x-Context`, and optional caller headers |
| `src/services/commerce/transaction.ts` | Transactions, price rules, profitability, commission, inventory availability operations | Gateway plus checkout OAuth token where needed |
| `src/services/commerce/vehicle-search.ts`, `src/services/commerce/vehicle-info.ts` | Inventory search and vehicle reads/status | Search token/context or vehicle-service credentials |
| `src/services/commerce/extras.ts`, `src/services/commerce/extras-offers.ts`, `src/services/commerce/transaction-extras.ts` | Catalog extras, offers, assigned extras, normalization | Integration-specific gateway/service requests |
| `src/services/commerce/finance.ts` | Direct create/view finance quote operations | `x-client-token` and Base64 tenant metadata; separate from checkout bearer authentication |
| `src/services/payments/tax-service.ts` | Direct tax calculations and parity-test transactions | Playwright `APIRequestContext`, basic authentication, optional debug headers |
| `tests/api/services` | Employee, customer-domain, and ExternalSystem journey clients | Suite-local request contexts with explicit authentication and `dispose()` |

`TenantGateway` supplies redaction helpers for credential-looking headers and request bodies. This does not establish that every service's logging is sanitized. It also overwrites `Content-Type` with JSON for non-GET/DELETE calls, so inspect form-auth requests before treating it as a general HTTP transport. Some service methods catch errors without consistently rethrowing, and token expiry handling is not unified.

For another application, keep the layering and replace endpoint paths, audiences, headers, tenant metadata, and response types. Prefer typed request/response contracts, explicit timeout/error behavior, and one documented authentication strategy per backend. Inject a request context or fetch function to support focused offline checks; `src/services/commerce/finance.ts` already accepts an injected fetch function.

Dispose any manually created Playwright request context. Closing a request context or browser is resource teardown; deleting a customer is business-data cleanup, with a separate policy.

## 8. Test data and test composition

### Data setup facade

`FixtureHelper` is an ordinary class, not a Playwright fixture. Instantiate it with no arguments. It coordinates several API clients:

| Operation | Current behavior |
| --- | --- |
| `createCustomer(partial)` | Adds `AUTOMATED_CUSTOMER_EMAIL`, creates the customer, and records a privacy agreement when a statement is available |
| `createEnquiry(customerId, partial?)` | Ingests a lead, converts/links it to the customer, and polls for the association |
| `createOffer(enquiryId, identifiers?)` | Creates a transaction, selects cash, attempts default collection/delivery setup, and retries certain unavailable-vehicle errors |
| `setupAppraisalTestData(options?)` | Creates customer/enquiry/appraisal, polls for API readiness, and returns IDs plus a navigation URL |
| `createBusinessSetup(...)` | Creates a company association and links it to an enquiry |
| `getCustomer`, `getEnquiry`, related read methods | Inspect data through backend services |

The facade also exposes mutations and deletion methods for maintenance. `createOffer()` can invoke the bulk `makeAllVehiclesAvailable()` operation on a retry, and it can select the first search result when identifiers are omitted. These are side effects to replace with scoped, deterministic setup in another project.

The shared marker is exported as `AUTOMATED_CUSTOMER_EMAIL`; `FIXTURE_SCOPE` and `getTestScope()` support identifying automation data. UI creation paths and lead variants do not all enforce the marker automatically, so explicitly preserve the identification scheme when extending them.

JSON templates live under `tests/fixtures`, and market defaults supply addresses, phone numbers, currency, tax domain, and designated vehicles. Clone cached templates before merging changes: `loadProjectJson()` uses `require()`, and some services merge into the imported object. Likewise, `createCustomer()` mutates its `partial.emailAddresses` array.

### Repository data lifecycle

The repository's documented policy in `CLAUDE.md` prohibits deleting business test data from spec files. `scripts/lint-no-cleanup.ts` enforces named deletion/cleanup patterns in `*.spec.ts`. Tests leave identifiable records for bulk maintenance through `scripts/clean-test-data.ts` and `scripts/clean-enquiries.ts`.

Deletion methods and legacy `cleanup()` interfaces still exist in source; their presence does not change that policy. Resource teardown and valuation-lock release remain necessary. A new project should choose and document its own data-retention policy before adopting these APIs.

Use fresh data per test for mutations; share setup in `beforeAll` only when backend state is read-only or explicitly reset. A fresh browser page does not reset persisted customer/transaction state. `SessionHelper` caches IDs on disk and does not validate that records still exist; `cleanupSession()` clears its entity cache entries rather than deleting backend records.

`test-data/registry.json` records named vehicles, trade-ins, extras, workbook deals, and oracles. Its price snapshots are descriptive: tests read live values rather than using those prices as expectations. Validate catalog consistency offline with `node scripts/test-data-registry.mjs --check`.

### Example using the existing repository APIs

This illustrates an authenticated UI check with API-created preconditions. It requires this repository's configured services and credentials.

```typescript
import { test, expect } from "@test";
import { FixtureHelper } from "@helper/fixture";
import { ensureAuthenticated } from "@helper/authGuard";
import { CustomerDetailPage } from "@page/customer/customerDetail";

test.describe("Customer details", { tag: ["@customer", "@allMarkets"] }, () => {
  test("opens a customer created through the API", async ({ page }) => {
    const data = new FixtureHelper();
    const details = new CustomerDetailPage(page);
    const customer = await test.step("Create customer", () =>
      data.createCustomer({ givenName: "Automation", familyName: "Reuse" })
    );

    await test.step("Open customer details", async () => {
      await ensureAuthenticated(page, `/customers/${customer.customerId}`);
      await details.assertCustomerDetailsHeadingText();
      await expect(page).toHaveURL(
        new RegExp(`/customers/${customer.customerId}(?:[/?#]|$)`)
      );
    });
  });
});
```

### Reusing complete journeys

`src/helper/criticalPathJourney.ts` composes three strategies:

| Strategy contract | Existing choices | Purpose |
| --- | --- | --- |
| `src/variant/lead-source/types.ts` | Walk-in, enquiry API, Partner Leads, PartnerSite | Create/open an enquiry and provide customer/vehicle information and navigation flags |
| `src/variant/vehicle-type/types.ts` | Physical, virtual, rich/configured virtual | Create an offer and optionally expose named configuration steps |
| `src/variant/deal-type/types.ts` | Cash, loan, lease, reserve | Configure the deal and expose payment-related settings |

See `tests/ui/application/criticalPaths/physicalVehicles/lead-nurture-cash.spec.ts` for a short composition entry point. The journey performs appraisal, quote, products, pricing, order, and payment steps through page objects and modules. It also contains direct locators, hardcoded domain data, waits, and response overrides; reuse the strategy design while replacing those details.

For smaller feature tests, shared support modules under `tests/ui/application/module/dealCalculator/support/` register hooks and sometimes scenario groups. They are imported through `@dcalc/*`. UAT-specific setup and business asexternalSystemons live under `tests/uat/support/`, imported through `@uat/*`. Keep reusable support out of spec files and avoid importing one spec from another.

## 9. Running this repository

These examples use **PowerShell**, matching this workspace. Run them from the directory containing `package.json`. Many existing npm scripts use POSIX environment assignment and the auth-refresh script uses Unix filesystem commands; direct commands below avoid that shell dependency.

```powershell
npm ci
npx playwright install chromium

$env:ENVIRONMENT = 'stage'
$env:MARKET = 'ca'
Remove-Item Env:TEST_SUITE -ErrorAction SilentlyContinue

# Inspect selection without running tests or browser setup.
npx playwright test tests/ui/application/module/customer --project=ui-chromium --list --reporter=list

# Run the selected feature suite; global setup handles authentication.
npx playwright test tests/ui/application/module/customer --project=ui-chromium

# Run critical paths or UAT explicitly.
npx playwright test --project=critical-paths --grep '@criticalPath'
npx playwright test --project=uat --workers=2

# Open the generated report.
npx playwright show-report
```

Force a fresh login without deleting files:

```powershell
$env:FORCE_LOGIN = 'true'
npx playwright test tests/ui/application/seeds/seed.spec.ts --project=ui-chromium
Remove-Item Env:FORCE_LOGIN -ErrorAction SilentlyContinue
```

Select a different market and filter incompatible tests explicitly:

```powershell
$env:MARKET = 'uk'
$env:FORCE_LOGIN = 'true'
npx playwright test tests/ui/application/module/customer --project=ui-chromium --grep-invert '@ca\b'
Remove-Item Env:FORCE_LOGIN -ErrorAction SilentlyContinue
```

API runs need the suite selector as well as the project selector:

```powershell
$env:MARKET = 'ca'
$env:TEST_SUITE = 'api'
npx playwright test --project=api
Remove-Item Env:TEST_SUITE -ErrorAction SilentlyContinue
```

For storefront tests, use `npx playwright test --config=playwright.storefront.config.ts --project=storefront`. That config disables global login, and storefront pages navigate using `STOREFRONT_BASE_URL`. It still imports `@test` in current specs, so check the worker-state behavior described above before relying on an anonymous context.

For production smoke, set `ENVIRONMENT=prod` and `TEST_SUITE=prod`, then select `--project=prod`. Its dedicated URL can be set with `APP_PROD_BASE_URL`. Keep this as a separate run; restore the environment selectors before returning to staging work.

Because file loads use `override: true`, a shell URL override can be replaced by an environment file. Verify effective configuration when using the existing local-server npm script.

## 10. Starting a new project

The following is a proposed small starter based on this framework's patterns. It is **not code already present in this repository**. Product routes, labels, and test IDs are examples to adapt to the new application. Begin with the runner and one feature, then introduce authentication, services, and journey variants as requirements arise.

### Step 1: Initialize dependencies and directories

From a new, empty project directory:

```powershell
npm init -y
npm install --save-dev @playwright/test@1.57.0 typescript@5.9.3 @types/node@22 dotenv@16.4.7 tsx@4.20.6
npx playwright install chromium
```

These package versions provide a baseline matching this checkout. Commit the generated lockfile and use `npm ci` thereafter. Add Faker, UUID, Lodash, date helpers, runtime path registration, and reporting integrations only when retained code needs them.

```text
src/
|-- config/environment.ts
|-- test.ts
|-- page/products.ts
|-- module/component.ts
|-- module/productSearch.ts
|-- helper/                    Add shared helpers as they become necessary
`-- services/                  Add clients for the new application's APIs
tests/
|-- ui/products.spec.ts
`-- fixtures/
playwright.config.ts
tsconfig.json
env.stage
.env.example
.gitignore
```

Create the listed files/directories. For `src/module/component.ts`, adapt `src/module/component.ts`, changing its `Page`/`Locator` import to a type-only import from `@playwright/test`. That keeps reusable library code independent of the test fixture entry point.

### Step 2: Define aliases

Use this starter `tsconfig.json`:

```json
{
  "compilerOptions": {
    "target": "ES2021",
    "lib": ["ES2021", "DOM"],
    "module": "commonjs",
    "moduleResolution": "node",
    "strict": true,
    "esModuleInterop": true,
    "resolveJsonModule": true,
    "skipLibCheck": true,
    "baseUrl": ".",
    "paths": {
      "@test": ["src/test.ts"],
      "@page/*": ["src/page/*"],
      "@module/*": ["src/module/*"],
      "@helper/*": ["src/helper/*"],
      "@services/*": ["src/services/*"]
    },
    "types": ["node", "@playwright/test"]
  },
  "include": ["src/**/*.ts", "tests/**/*.ts", "playwright.config.ts"]
}
```

Playwright resolves these test imports. Configure alias support separately for standalone tools that need it, or use relative imports for those tool entry points.

### Step 3: Load validated application settings

Put a non-secret placeholder such as `BASE_URL=https://app.example.test` in `env.stage`. Keep credentials in an ignored `.env` or CI secrets.

Unlike this repository's current loader, this proposed `src/config/environment.ts` rejects unknown environments and preserves shell/CI precedence:

```typescript
import { existsSync, readFileSync } from "node:fs";
import { parse } from "dotenv";

const name = process.env.ENVIRONMENT ?? "stage";
if (!["dev", "int", "stage", "prod"].includes(name)) {
  throw new Error(`Unsupported ENVIRONMENT: ${name}`);
}

const fileValues: Record<string, string> = {};
for (const file of [`env.${name}`, ".env"]) {
  if (existsSync(file)) Object.assign(fileValues, parse(readFileSync(file)));
}
const values = { ...fileValues, ...process.env };
const baseURL = values.BASE_URL;
if (!baseURL) throw new Error("BASE_URL is required");

export const environment = { name, baseURL };
```

This starter intentionally has one environment axis. Add a validated market registry and an intermediate overlay when the new application needs multiple markets or tenants.

### Step 4: Configure the runner

Create `playwright.config.ts`:

```typescript
import { defineConfig, devices } from "@playwright/test";
import { environment } from "./src/config/environment";

const isCI = process.env.CI === "true";

export default defineConfig({
  testDir: "./tests/ui",
  forbidOnly: isCI,
  fullyParallel: false,
  workers: 2,
  retries: 0,
  timeout: 60_000,
  expect: { timeout: 10_000 },
  outputDir: "test-results/artifacts",
  reporter: [["list"], ["html", { open: "never" }]],
  use: {
    baseURL: environment.baseURL,
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
    video: "retain-on-failure"
  },
  projects: [{ name: "ui-chromium", use: { ...devices["Desktop Chrome"] } }]
});
```

These shorter timeouts and worker settings are starter choices, not the defaults of the current Application suite. Add API, authenticated UI, anonymous UI, and production projects with explicit selection boundaries when required.

### Step 5: Compose a component and page

Create `src/module/productSearch.ts`:

```typescript
import type { Page } from "@playwright/test";
import { Component } from "@module/component";

export class ProductSearch extends Component {
  constructor(page: Page) {
    super(page, page.getByTestId("product-search"));
  }

  async search(query: string): Promise<void> {
    await this.waitForReady();
    await this.getByRole("searchbox", { name: "Search products" }).fill(query);
    await this.getByRole("button", { name: "Search", exact: true }).click();
  }
}
```

Create `src/page/products.ts`:

```typescript
import { expect } from "@playwright/test";
import type { Locator, Page } from "@playwright/test";
import { ProductSearch } from "@module/productSearch";

export class ProductsPage {
  readonly search: ProductSearch;
  readonly results: Locator;

  constructor(private readonly page: Page) {
    this.search = new ProductSearch(page);
    this.results = page.getByTestId("product-results");
  }

  async goto(): Promise<void> {
    await this.page.goto("/products");
    await expect(this.page.getByRole("heading", { name: "Products", exact: true }))
      .toBeVisible();
  }
}
```

### Step 6: Add a central test entry point

This proposed `src/test.ts` injects a page object while retaining Playwright's standard page/context lifecycle:

```typescript
import { test as base } from "@playwright/test";
import { ProductsPage } from "@page/products";

export const test = base.extend<{ productsPage: ProductsPage }>({
  productsPage: async ({ page }, use) => {
    await use(new ProductsPage(page));
  }
});

export { expect } from "@playwright/test";
```

When adding authentication, implement the new application's login separately. Prefer a setup project or worker-scoped login fixture that produces `storageState`, followed by the standard context/page fixtures. If accounts or backend records are shared, design their isolation explicitly. Namespace saved state by environment, market/tenant, account, and worker as needed; anonymous projects should always use an empty state.

### Step 7: Write one scenario and verify selection

Create `tests/ui/products.spec.ts` after adapting the example application contract:

```typescript
import { test, expect } from "@test";

test("finds a product", { tag: ["@products", "@smoke"] }, async ({ productsPage }) => {
  await productsPage.goto();
  await productsPage.search.search("Camera");
  await expect(productsPage.results).toContainText("Camera");
});
```

Add scripts such as `test: playwright test`, `test:ui: playwright test --ui`, and `typecheck: tsc --noEmit` to the new package. Add `.env`, `auth-state*.json`, `node_modules/`, `test-results/`, `playwright-report/`, and local data caches to `.gitignore`.

```powershell
npx tsc --noEmit
npx playwright test --list --reporter=list
npx playwright test --project=ui-chromium
```

Then introduce an API client and data factory for prerequisites, followed by shared domain journeys only when several scenarios need them. Keep domain configuration outside general UI utilities.

## 11. Reporting, CI, and optional tooling

### Reports and diagnostic artifacts

The main config registers HTML, JUnit, JSON, and two custom TestManagement reporters. It adds the console `list` reporter in CI.

| Output | Location/behavior |
| --- | --- |
| HTML | `playwright-report/` |
| JUnit | `test-results/junit.xml` |
| JSON | `test-results/results.json` |
| Per-test artifacts | `test-results/artifacts/` |
| Trace setting | CI: retain on failure; local: on first retry |
| Screenshot setting | Only on failure |
| Video setting | CI: retain on failure; local: on |
| Additional extended-fixture attachments | Failure URL, rendered correlation ID, optional CI run URL |

These are configured settings; verify artifact generation for custom contexts. In particular, the extended page fixture bypasses the standard context factory's video setup and does not provide `recordVideo` itself. Also, local `on-first-retry` tracing produces no trace in a run with zero retries. Use an explicit trace mode when investigating locally.

### TestManagement integration

- `src/services/test-management/test-management-reporter.ts` publishes annotated tests when `TEST_MANAGEMENT_REPORTING_ENABLED=true`; CI alone does not enable it. It looks for annotation type `test-management-testId`.
- `src/services/test-management/test-management-hook.ts` and `src/services/test-management/test-management-orchestrator.ts` support filtered execution/reporting workflows.
- `src/services/test-management/uat-test-management-reporter.ts` uses `tests/uat/test-management-map.json`. `UAT_TEST_MANAGEMENT=dry-run` writes a local mapping result; `UAT_TEST_MANAGEMENT=post` publishes cycles/executions.
- UAT aggregation distinguishes skipped/not-run cases and expected product deviations. A green expected-failure test is not automatically a business pass.

These integrations require project-specific mappings, credentials, and cycle/folder settings. Keep them optional in a new project. Existing workflow guidance is in `src/services/test-management/TEST_MANAGEMENT_WORKFLOW.md`.

### CI patterns worth reusing

Review `.github/workflows/e2e-flows-playwright.yml`, `.github/workflows/uat-playwright.yml`, and `.github/workflows/lint-no-cleanup.yml` as examples:

1. Check out source, select Node, install from lockfile, and install matching browser binaries/dependencies.
2. Supply environment selectors and secrets separately, then run an explicit project/feature selection.
3. Preserve results and diagnostic artifacts even when tests fail.
4. Compare expected test inventory with actual results when complete UAT execution is required. `scripts/summarize-playwright-results.mjs` supports that check.
5. Serialize workflows when they mutate backend resources shared across runners. A temporary-directory lock coordinates only workers on one machine; UAT also has workflow-level concurrency control.
6. Add Chat/test-management publishing only when those integrations are configured for the new project.

Do not copy organizational runners, container registry access, webhook configuration, or version overrides unchanged. Several existing workflows select Playwright `v1.56.0` and install that package version after `npm ci`, while the lockfile resolves `1.57.0`. Use one consistent runner/package/browser version strategy in a new project. Some existing workflows invoke `ts-node`, which is not declared in `package.json`; use the declared `tsx` runner or explicitly add the needed dependency.

### Optional maintenance and agent tooling

| Tool | Purpose | Dependencies to retain if reused |
| --- | --- | --- |
| `scripts/update-catalog.ts` | Inspect source and generate/check `.claude/PAGE_OBJECT_CATALOG.json` | `ts-morph`, source layout, catalog path; review path handling across operating systems |
| `scripts/test-data-registry.mjs` | Offline named-data consistency checks | Registry plus domain constants and fixture sources |
| `scripts/sanitize-results.ts`, `scripts/compare-results.ts` | Produce and compare run summaries | Playwright JSON report format and baseline storage |
| `scripts/impact-analysis.mjs`, `scripts/impact-select.mjs` | Map automation or application changes to selected test tags | `.claude/impact-map.json`; some modes also require Git/GitHub CLI |
| `scripts/case-plan.mjs` | Plan/check test coverage for imported case definitions | Case input format and supporting script library |
| `scripts/heal-triage.mjs`, `scripts/heal-guard.mjs`, `scripts/heal-report.mjs` | Triage failures, constrain repairs, and prepare repair reports | Result formats, Git state, repository-specific workflow assumptions |
| `docs/AGENT_USAGE.md`, `.claude` | Optional planning/generation/debugging instructions and catalogs | Tool configuration and application context; these are not required for ordinary Playwright execution |

## 12. Reuse limitations and migration checklist

### Findings to account for during extraction

| Finding in this checkout | Action when reusing |
| --- | --- |
| README/agent guidance has older authentication, alias, cleanup, and runner descriptions | Follow the implementation and deliberate policy; regenerate documentation for the extracted version |
| Auth cache names omit environment/tenant; local reuse duplicates a session across worker files | Include the relevant scope in filenames and choose a worker/account/session strategy |
| Custom page creation can override anonymous `storageState` and creates a context different from the injected `context` fixture | Retain standard context/page fixtures or explicitly handle state, teardown, and artifacts |
| Availability mocking is enabled by default, and some workflows add their own override | Make mocks explicit and scoped; keep real inventory-status checks unmocked |
| Bare runs include all configured projects; UI discovery overlaps production-smoke files and includes diagnostics | Create explicit suite boundaries and exclusions before using broad commands |
| Environment files overwrite shell/CI values and selectors are read before file loading | Validate selectors and define predictable precedence |
| `@utils/*` has no matching source directory | Remove it or create the intended utility layer |
| `fixtures:*:list` scripts reference missing `scripts/fixture-list.ts`; `analyse` references missing `scripts/analyse-failures.ts` | Remove or replace incomplete package scripts |
| Some npm scripts assume Unix shell syntax and filesystem commands | Use portable scripts or document shell-specific alternatives |
| JSON templates can be cached/mutated; `FixtureHelper` constructs many services eagerly | Clone templates, use typed factories, and initialize only needed clients |
| `StorageHelper` writes prices to `data/prices.json` but reads/deletes `prices.json`; session/price files are shared | Correct paths and partition state by test/run/worker or keep it in memory |
| Currency parsing assumes formatting that can mishandle comma decimals | Use explicit locale/currency contracts and dedicated numeric data for calculations |
| Some helpers fall back to forced clicks, arbitrary options, or swallowed readiness errors | Narrow the helper contract and assert the required outcome |
| API error, token-expiry, and transport behavior varies by service | Establish a consistent service contract for the new backends |
| Finance/tax oracles embed Canadian automotive rules and captured fixtures | Port only after validating the new domain and its independent expected-value source |
| CI runner versions and invocation tools can differ from declared dependencies | Align versions, runtime tools, and browser installation with the lockfile |

### Migration checklist

- [ ] Create the project with a compatible, pinned Node/Playwright toolchain and committed lockfile.
- [ ] Add compiler aliases only for directories that exist; keep reusable code independent of test-only side effects.
- [ ] Define validated application settings, placeholder env files, secrets handling, and configuration precedence.
- [ ] Port the component base and only the general helpers needed by the first feature.
- [ ] Implement the new application's pages, UI modules, and backend clients.
- [ ] Design authenticated and anonymous projects with isolated state and explicit suite selection.
- [ ] Choose a data lifecycle policy; identify generated records and scope any maintenance operations.
- [ ] Remove Application URLs, tenant IDs, inventory IDs, email markers, fixtures, business rules, and integration credentials from extracted code.
- [ ] Make response mocks opt-in and verify a real-backend scenario where that coverage is required.
- [ ] Verify type checking, test discovery, one UI scenario, and any API scenario added to the starter.
- [ ] Verify failure diagnostics and CI artifacts, including traces/video when configured.
- [ ] Add reporting, impact selection, generated catalogs, and journey variants only when the project needs them.

Use this guide as an architecture reference and adapt every application-specific helper, path, and integration contract to the target project.

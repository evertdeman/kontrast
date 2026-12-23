# Contributing to Kontrast

Thank you for helping out. Bug reports, ideas, documentation and code are all welcome.

> [!CAUTION]
> **Never attach real patient data** to an issue or pull request, including screenshots that show patient details. Anonymised files can still contain identifying text or faces in the images. Describe the file instead, or use the sample study or a public test file.

## Reporting a problem

[Open an issue](https://github.com/evertdeman/kontrast/issues) and include:

- what you did, what you expected and what happened instead
- your browser and operating system
- if a file does not open or displays incorrectly: its modality, where it came from (scanner or export software) and its transfer syntax

## Before you write code

- **Small changes**, such as bug fixes, tests and documentation: go ahead and open a pull request.
- **Anything bigger**, such as a new feature, a new dependency or a change to the design: open an issue first, so we can agree on it before you spend time on it.

Some things will not change:

- **Files never leave the user's computer.** No uploads, analytics, cookies or requests to other servers. The Content Security Policy and the privacy tests enforce this.
- **Kontrast is not a medical device.** Features meant for diagnosis or treatment are out of scope.

## Setting up

You need [Node.js](https://nodejs.org/) 22.12 or later and [pnpm](https://pnpm.io/) 12. Fork and clone the repository, then:

```bash
pnpm install
pnpm exec playwright install chromium firefox   # once, for the end-to-end tests
pnpm dev
```

The [README](README.md#project-layout) describes the project layout.

## Opening a pull request

1. Create a branch from `main` and keep the pull request to one topic.
2. Add or update tests for behaviour you change. Do not commit real patient data as test files; the helpers in `src/test/` create DICOM files in memory.
3. Run the same checks as CI:

   ```bash
   pnpm lint
   pnpm typecheck
   pnpm test
   pnpm test:e2e
   ```

4. Write commit messages as [Conventional Commits](https://www.conventionalcommits.org/), such as `fix: keep the slice position when switching series`. They decide the next version number and appear in the changelog.
5. Use American English in code and British English in the interface and documentation.

You may use AI tools, but you are responsible for what you submit: make sure you understand it and have tested it.

Kontrast is maintained in spare time, so a review may take a while, and not every pull request can be merged.

## Licence and contributor agreement

Kontrast is licensed under the [AGPL-3.0](LICENSE). Before your first contribution can be merged, you need to agree to the [Contributor Licence Agreement](CLA.md) by ticking the box in the pull request description.

In short: you keep the copyright to your work, and you allow the author to publish it as part of Kontrast under the AGPL and also under other licences, including commercial ones. That is what makes it possible to offer Kontrast under a separate commercial licence.

# [1.11.0](https://github.com/evertdeman/kontrast/compare/v1.10.1...v1.11.0) (2026-12-23)

### Bug Fixes

* keep removed studies out when files are being added ([5fc895b](https://github.com/evertdeman/kontrast/commit/5fc895bf3e481d97b6eb3bec2b89da03e6f9e7d8))

### Features

* remove a series or a whole patient from the session ([a8f24d1](https://github.com/evertdeman/kontrast/commit/a8f24d12e7a70b6e7e62e7d6c8be70397aed3cd2))

## [1.10.1](https://github.com/evertdeman/kontrast/compare/v1.10.0...v1.10.1) (2026-12-23)

### Bug Fixes

* anonymise files without a patient ID along with the rest ([ea10eb6](https://github.com/evertdeman/kontrast/commit/ea10eb68f0724fe4f374675ebb145043b8693622))
* do not group nameless studies by an ID that others may share ([29143cd](https://github.com/evertdeman/kontrast/commit/29143cd0dd5008298a52e7ea2921086cdc2cafa5))
* only edit the chosen series when studies share a series UID ([dda3d06](https://github.com/evertdeman/kontrast/commit/dda3d06cbe2c99436f60b24e1ad7bebebf6f148c))

# [1.10.0](https://github.com/evertdeman/kontrast/compare/v1.9.0...v1.10.0) (2026-12-23)

### Bug Fixes

* group de-identified studies that share a distinctive patient ID ([a34385e](https://github.com/evertdeman/kontrast/commit/a34385ecfc309079cd185cd71178534cd03355e8))

### Features

* anonymise or edit all studies of a patient at once ([1961bd8](https://github.com/evertdeman/kontrast/commit/1961bd8364de0b4c45e1c486c9bc92efadc1dccd))

# [1.9.0](https://github.com/evertdeman/kontrast/compare/v1.8.1...v1.9.0) (2026-12-23)

### Bug Fixes

* only group studies that are clearly of the same patient ([70db6c9](https://github.com/evertdeman/kontrast/commit/70db6c92e3b27d607f8c9510061bb47f1c9ee392))

### Features

* group studies by patient and open them together ([6494d5c](https://github.com/evertdeman/kontrast/commit/6494d5c4c55b1ebfba88bd5c889ee3edb1114cd7))

## [1.8.1](https://github.com/evertdeman/kontrast/compare/v1.8.0...v1.8.1) (2026-12-09)

### Bug Fixes

* **landing:** fill the viewport on tall screens ([a1b085f](https://github.com/evertdeman/kontrast/commit/a1b085fbf8f1405fe5b5913fa2dd3f781ef6ac37))

# [1.8.0](https://github.com/evertdeman/kontrast/compare/v1.7.0...v1.8.0) (2026-11-26)

### Features

* add imprint page (§ 5 DDG) ([1a42ef6](https://github.com/evertdeman/kontrast/commit/1a42ef63b977bdbd2e8a0e619cbd6c36d0ddce89))
* add PWA manifest, social meta tags and icons ([48b2c27](https://github.com/evertdeman/kontrast/commit/48b2c27b8b0873f6bb26f7a6281e2cee853b2350))

# [1.7.0](https://github.com/evertdeman/kontrast/compare/v1.6.0...v1.7.0) (2026-11-24)

### Features

* Add nifti support ([#16](https://github.com/evertdeman/kontrast/issues/16)) ([bdc21b2](https://github.com/evertdeman/kontrast/commit/bdc21b293c5cb0a7045e03c82f8e5894c57e2a3a))

# [1.6.0](https://github.com/evertdeman/kontrast/compare/v1.5.0...v1.6.0) (2026-11-18)

### Features

* **sample:** replace CT phantom with a simulated brain MRI ([8c0a24f](https://github.com/evertdeman/kontrast/commit/8c0a24fe3e79a37078af93f5955a4c292bf2bf6d))

### Performance Improvements

* **sample:** compress the sample with lossy JPEG 2000 ([89c0cd9](https://github.com/evertdeman/kontrast/commit/89c0cd9f6659f5adcde58376b767ad3224829474))

# [1.5.0](https://github.com/evertdeman/kontrast/compare/v1.4.0...v1.5.0) (2026-11-18)

### Features

* add a privacy page, and block outside connections with a CSP ([03dc28b](https://github.com/evertdeman/kontrast/commit/03dc28b219442c7cd2c9624b42f9b05d24607076))
* share one header across the landing and studies pages, and mention anonymising in the hero ([8ea31b8](https://github.com/evertdeman/kontrast/commit/8ea31b84cb983fff51157d99eade03b45a42097e))
* **viewer:** tidy the header panel and group the toolbar ([b8c93d5](https://github.com/evertdeman/kontrast/commit/b8c93d569fff1085ff19ac0d61231087429f6513))

### Performance Improvements

* load the sample study as one zip ([c37e3bf](https://github.com/evertdeman/kontrast/commit/c37e3bf70f777ae1a72946818b381cf50662da47))

# [1.4.0](https://github.com/evertdeman/kontrast/compare/v1.3.1...v1.4.0) (2026-11-18)

### Bug Fixes

* use styled selects in the tag editor ([a0bd79a](https://github.com/evertdeman/kontrast/commit/a0bd79a54826d993e00c39344edacce5ba9f5465))

### Features

* edit tags for testing, and open or download copies made in Kontrast ([49144f8](https://github.com/evertdeman/kontrast/commit/49144f8ca7ddd3fb61f1b40c6286fbe05303b2fd))
* **landing:** show what the app does in the feature cards ([49897db](https://github.com/evertdeman/kontrast/commit/49897db7e71872e92d19e8c544792e6512d0ea1d))

## [1.3.1](https://github.com/evertdeman/kontrast/compare/v1.3.0...v1.3.1) (2026-11-18)

### Bug Fixes

* decode names and text in the file's character set ([e17c547](https://github.com/evertdeman/kontrast/commit/e17c547a12f7178b8bcce00a4557edcbdf64a98d))
* show no scan range for series with slices in several planes ([3c25344](https://github.com/evertdeman/kontrast/commit/3c25344d950320f8e1a6a850976ad15fe8f55891))
* wrap long values in the study details dialog ([a21af89](https://github.com/evertdeman/kontrast/commit/a21af89d0d176ad4eeaaff3a7e84d1b2a627d287))

# [1.3.0](https://github.com/evertdeman/kontrast/compare/v1.2.0...v1.3.0) (2026-11-18)

### Features

* show study details, and confirm before removing a study or leaving ([dc6d424](https://github.com/evertdeman/kontrast/commit/dc6d424ca81cb734e9ebab46bbfaf22781a7fc22))

# [1.2.0](https://github.com/evertdeman/kontrast/compare/v1.1.0...v1.2.0) (2026-11-18)

### Features

* manage studies in the session, and add thumbnails, CT presets and ROI tools ([a117e52](https://github.com/evertdeman/kontrast/commit/a117e525824a6a2bf094bd2cccfb4a11bef9f163))

# [1.1.0](https://github.com/evertdeman/kontrast/compare/v1.0.4...v1.1.0) (2026-11-18)

### Bug Fixes

* **anonymise:** say what the anonymisation does not cover ([d3b3b44](https://github.com/evertdeman/kontrast/commit/d3b3b447c0a76503f591a08af487ee66a9a3b436))

### Features

* anonymise a study and save it as a zip ([be3340e](https://github.com/evertdeman/kontrast/commit/be3340e4c07ceec93897392c1b7ba6efc1e1a5b9))
* follow the profile table and add options to keep dates and patient details ([0090b21](https://github.com/evertdeman/kontrast/commit/0090b21bf5300378880437731d812495b78307b2))
* shift dates by default when anonymising ([1e7a911](https://github.com/evertdeman/kontrast/commit/1e7a911cedfa7a827d48cd085f29b59d5195d36f))

## [1.0.4](https://github.com/evertdeman/kontrast/compare/v1.0.3...v1.0.4) (2026-11-18)

### Bug Fixes

* unpack large zip archives without crashing the page ([3aab95f](https://github.com/evertdeman/kontrast/commit/3aab95fa1833a14e2f1757a9c4b790b5c1cd9fb1))

## [1.0.3](https://github.com/evertdeman/kontrast/compare/v1.0.2...v1.0.3) (2026-11-18)

### Bug Fixes

* Improve subtitle on landing page ([158f123](https://github.com/evertdeman/kontrast/commit/158f1238c3a35a91a83f4e92e26d920d4839bc73))

## [1.0.2](https://github.com/evertdeman/kontrast/compare/v1.0.1...v1.0.2) (2026-11-18)

### Bug Fixes

* **landing:** reword the hero description ([b5d09d4](https://github.com/evertdeman/kontrast/commit/b5d09d4622fb059bcc7747844bbdc55272961bb1))
* release files and stop indexing when the session is cleared ([ef46c84](https://github.com/evertdeman/kontrast/commit/ef46c84350a5cc66f9915311a6f7fdf5c6864789))
* **viewer:** keep W/L readout and tool selection in sync ([c138937](https://github.com/evertdeman/kontrast/commit/c138937aa7cc780635bda99e73356ae9ae29c26f))

## [1.0.1](https://github.com/evertdeman/kontrast/compare/v1.0.0...v1.0.1) (2026-11-17)

### Bug Fixes

* show the real app version in the footer ([bb2272f](https://github.com/evertdeman/kontrast/commit/bb2272f9cf5ad235f034b5cbfa9f9a91b3b9c34f))

# 1.0.0 (2026-11-17)

### Bug Fixes

* drop contradictory series count from landing mock ([7d4e3fe](https://github.com/evertdeman/kontrast/commit/7d4e3fe5f3dd19b9d2900bddd4afda40fa39101d))

### Performance Improvements

* lazy-load the viewer to shrink initial bundle ([b3202bf](https://github.com/evertdeman/kontrast/commit/b3202bf755abdd739d11e0fbc6582802be69fed8))

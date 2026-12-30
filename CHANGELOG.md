# Changelog

## [1.1.0](https://github.com/NawfalRAZOUK7/Mini-E-Commerce/compare/v1.0.1...v1.1.0) (2026-12-30)


### Features

* **api:** @Feature() decorator, a route of a feature that is off answers 404 ([#236](https://github.com/NawfalRAZOUK7/Mini-E-Commerce/issues/236)) ([15d2947](https://github.com/NawfalRAZOUK7/Mini-E-Commerce/commit/15d2947808cbb478b3a3479719ba72e446c337ea))
* **api:** admin routes GET /features/manage, PATCH /features/:key, GET /features/changes ([#237](https://github.com/NawfalRAZOUK7/Mini-E-Commerce/issues/237)) ([cb90da8](https://github.com/NawfalRAZOUK7/Mini-E-Commerce/commit/cb90da86227feebf4144e45373b6c7e648b42d52))
* **api:** change a feature flag in one transaction with its log line ([#237](https://github.com/NawfalRAZOUK7/Mini-E-Commerce/issues/237)) ([91791aa](https://github.com/NawfalRAZOUK7/Mini-E-Commerce/commit/91791aa002e99d3019064df2bb2d4f505ad455e5))
* **api:** feature flags service, on for everyone or for some associations, kept 10 s in memory ([#236](https://github.com/NawfalRAZOUK7/Mini-E-Commerce/issues/236)) ([5d31879](https://github.com/NawfalRAZOUK7/Mini-E-Commerce/commit/5d3187999c12713350f3233fa03e1e009f2ab22f))
* **api:** GET /api/features, the features that are on ([#236](https://github.com/NawfalRAZOUK7/Mini-E-Commerce/issues/236)) ([936c4f5](https://github.com/NawfalRAZOUK7/Mini-E-Commerce/commit/936c4f5cb31eb78909e65d1f4b953b2db638e865))
* **db:** feature_flag_changes table, who changed a flag and how ([#237](https://github.com/NawfalRAZOUK7/Mini-E-Commerce/issues/237)) ([22e77a3](https://github.com/NawfalRAZOUK7/Mini-E-Commerce/commit/22e77a3059830f263f0ce775a274b5bd3fddff5c))
* **db:** feature_flags and feature_flag_associations tables ([#236](https://github.com/NawfalRAZOUK7/Mini-E-Commerce/issues/236)) ([3cf13fa](https://github.com/NawfalRAZOUK7/Mini-E-Commerce/commit/3cf13faf6c09eb3311c66585535644b751b3610e))
* **db:** seed the flags of v1.1.0 to v1.3.0, all off ([#236](https://github.com/NawfalRAZOUK7/Mini-E-Commerce/issues/236)) ([c489c7b](https://github.com/NawfalRAZOUK7/Mini-E-Commerce/commit/c489c7b7c9c4ab6d929e214a7891dae6c2d176e3))
* **front:** admin page Fonctionnalités, switch a flag and see the last changes ([#237](https://github.com/NawfalRAZOUK7/Mini-E-Commerce/issues/237)) ([380d642](https://github.com/NawfalRAZOUK7/Mini-E-Commerce/commit/380d642543001f0768eb3a5bbc1382c99e599c66))
* **front:** Gestion menu with Associations, Utilisateurs and Fonctionnalités, the admin links fit on one line ([#237](https://github.com/NawfalRAZOUK7/Mini-E-Commerce/issues/237)) ([c5dc424](https://github.com/NawfalRAZOUK7/Mini-E-Commerce/commit/c5dc42448646dc7c74ba583fe7c556b7f2d5a0bf))


### Documentation

* **decisions:** D44, up to date branches instead of a merge queue ([1be2fca](https://github.com/NawfalRAZOUK7/Mini-E-Commerce/commit/1be2fcaf4e32621dfe11a879a19ca7158fa2b53c))
* feature flag changes in the data model, the ERD and the API contract ([#237](https://github.com/NawfalRAZOUK7/Mini-E-Commerce/issues/237)) ([eb0142f](https://github.com/NawfalRAZOUK7/Mini-E-Commerce/commit/eb0142f193cf782f689d591fdb694081a325ec11))
* feature flags in the data model, the ERD and the API contract ([#236](https://github.com/NawfalRAZOUK7/Mini-E-Commerce/issues/236)) ([fd8361c](https://github.com/NawfalRAZOUK7/Mini-E-Commerce/commit/fd8361c969a356b8f0425bada8229d7d3f663642))
* up to date branches in the contributing guide, the README and the runbook ([8fc488d](https://github.com/NawfalRAZOUK7/Mini-E-Commerce/commit/8fc488dac5598cc59c9350fd72f1ae77538f3a16))
* workflow lint and pull request labels in the README, the contributing guide and D45 ([4c05c66](https://github.com/NawfalRAZOUK7/Mini-E-Commerce/commit/4c05c66fb5d1dbe72954ee62d6426d881c61743d))


### Tests

* **api:** admin page of the feature flags on a real database ([#237](https://github.com/NawfalRAZOUK7/Mini-E-Commerce/issues/237)) ([b157205](https://github.com/NawfalRAZOUK7/Mini-E-Commerce/commit/b157205dfa92f2420e2fb7d80f0426649feadbdc))
* **api:** feature flags on a real database ([#236](https://github.com/NawfalRAZOUK7/Mini-E-Commerce/issues/236)) ([b258554](https://github.com/NawfalRAZOUK7/Mini-E-Commerce/commit/b2585542ee87c445f9b17fda014c88170a4d363e))


### CI/CD

* **audit:** lint the workflows and the composite actions with actionlint and zizmor ([8e10ce7](https://github.com/NawfalRAZOUK7/Mini-E-Commerce/commit/8e10ce7e74c587910131c1d0eb87dc2a84460dd5))
* bring the auto-merge pull requests up to date after each push to main ([b2cf3cb](https://github.com/NawfalRAZOUK7/Mini-E-Commerce/commit/b2cf3cbe955ebac97924ab1daa7dce7370c15dec))
* labels of the pull requests from the folders they change ([d9406d7](https://github.com/NawfalRAZOUK7/Mini-E-Commerce/commit/d9406d75e9e69dc58012aa7e3796e00602ef562d))
* workflow that labels each pull request, with its size ([8f6e406](https://github.com/NawfalRAZOUK7/Mini-E-Commerce/commit/8f6e406bc91129a6aa6baee18f3931d302b62c6e))
* zizmor configuration, the two checked writes to GITHUB_ENV and GITHUB_PATH ([b1c83fd](https://github.com/NawfalRAZOUK7/Mini-E-Commerce/commit/b1c83fddbacec507bfd5591f6d3e9daccaf1e2bc))

## [1.0.1](https://github.com/NawfalRAZOUK7/Mini-E-Commerce/compare/v1.0.0...v1.0.1) (2026-12-29)


### Bug fixes

* **ci:** escape the backslashes before the pipes in the test summary (CodeQL) ([9b39496](https://github.com/NawfalRAZOUK7/Mini-E-Commerce/commit/9b39496bc8e86e0d868b0ec12803ad99da6c950c))
* **e2e:** escape the backslashes before the pipes in the summary table (CodeQL) ([a6017fd](https://github.com/NawfalRAZOUK7/Mini-E-Commerce/commit/a6017fd78c732765badb2bdbfd1ff0f26970459f))

## [1.0.0](https://github.com/NawfalRAZOUK7/Mini-E-Commerce/compare/v0.10.0...v1.0.0) (2026-12-29)


### Features

* **monitoring:** k6 service (profile load), remote write to Prometheus, Grafana dashboard ([3e6e295](https://github.com/NawfalRAZOUK7/Mini-E-Commerce/commit/3e6e2950cb2285441f12b46bab65c5d38dada8c0))


### Bug fixes

* **ci:** start-stack exports the .env of the job, read by the smoke tests ([73c056c](https://github.com/NawfalRAZOUK7/Mini-E-Commerce/commit/73c056c34208f560bfcac57604cbc2c312459dea))
* **web:** accessibility problems found by axe (names, chart, decorative text) ([7b2039a](https://github.com/NawfalRAZOUK7/Mini-E-Commerce/commit/7b2039a385bf49f7533f53bc3cddc13787e1e924))
* **web:** decorative words drawn by CSS, robots.txt (Lighthouse) ([aa4d155](https://github.com/NawfalRAZOUK7/Mini-E-Commerce/commit/aa4d1559e2e6e878b6daf2697a0b5e2190fc65e6))


### Documentation

* accessibility and Lighthouse checks, D40 ([168542b](https://github.com/NawfalRAZOUK7/Mini-E-Commerce/commit/168542ba19e129dd94bde6071544db994c41def0)), refs [#114](https://github.com/NawfalRAZOUK7/Mini-E-Commerce/issues/114)
* architecture with C4, roles and permissions, CI/CD, monitoring ([41be9a6](https://github.com/NawfalRAZOUK7/Mini-E-Commerce/commit/41be9a610a22ca649698967822dc8f810db80353))
* C4 diagrams (context, containers, backend components) and CI/CD ([c15dfe2](https://github.com/NawfalRAZOUK7/Mini-E-Commerce/commit/c15dfe2e29b2a0481f02f4742590c042eb2630e5))
* citation file for the cite this repository button ([4bc43e0](https://github.com/NawfalRAZOUK7/Mini-E-Commerce/commit/4bc43e06c25c049d4f4332106f9e6ee9f4b1ab5a))
* code of conduct ([b9bed9e](https://github.com/NawfalRAZOUK7/Mini-E-Commerce/commit/b9bed9e72c42b3e32651d08d9c98ad09adfb8bf0))
* comments, pages and decisions use the new numbers of the use cases and stories ([4e1c60e](https://github.com/NawfalRAZOUK7/Mini-E-Commerce/commit/4e1c60ef057112101db7a23559b7797db162c5a5))
* **conception:** overview with the four actors and the scope delivered in 1.0.0 ([5c1a481](https://github.com/NawfalRAZOUK7/Mini-E-Commerce/commit/5c1a48185985ab39f0629c033d544d081a461444))
* **conception:** ten use cases and the description of placing an order ([0bff7b1](https://github.com/NawfalRAZOUK7/Mini-E-Commerce/commit/0bff7b1b7c18f48ef4c816086a78563cf3bddf82))
* **conception:** the 29 user stories, by actor, with their origin ([f829930](https://github.com/NawfalRAZOUK7/Mini-E-Commerce/commit/f8299301999ee9ea849fca3e7981bc92ba6d62fb))
* **conception:** use case diagram with the manager, the administrator and the email service ([f04465d](https://github.com/NawfalRAZOUK7/Mini-E-Commerce/commit/f04465d066f03aceddf56384d60a70f8b8b091ec))
* contributing guide, from the issue to the merge ([96976d0](https://github.com/NawfalRAZOUK7/Mini-E-Commerce/commit/96976d04cd7b29e4b8431d10aba4b41b9da36efd))
* load test, runbook and D42 ([695c10f](https://github.com/NawfalRAZOUK7/Mini-E-Commerce/commit/695c10f9a1de3bf434e4be8db8fe203b72f2a0cf)), refs [#110](https://github.com/NawfalRAZOUK7/Mini-E-Commerce/issues/110)
* merge pull requests with another body, D43 ([fe234bf](https://github.com/NawfalRAZOUK7/Mini-E-Commerce/commit/fe234bf70db15415cc5c8ad251f7a58905c8a966))
* MIT license, also declared in the backend and frontend packages ([0a1bbe0](https://github.com/NawfalRAZOUK7/Mini-E-Commerce/commit/0a1bbe05d7cc817792fd23c754bfc12a22ad05dd))
* Node 26, the whole CI in the README, release 1.0.0 in the examples, nightly mirror ([70a5b7e](https://github.com/NawfalRAZOUK7/Mini-E-Commerce/commit/70a5b7e983d0b84998bab5be87227fc5a04ab0d5))
* one build of the images in the CI, D41 ([23cbc75](https://github.com/NawfalRAZOUK7/Mini-E-Commerce/commit/23cbc751fac447d8a92bd23bc6a810a50ede2a6b)), refs [#191](https://github.com/NawfalRAZOUK7/Mini-E-Commerce/issues/191)
* **readme:** features by role, stack, configuration, API, monitoring ([417acc7](https://github.com/NawfalRAZOUK7/Mini-E-Commerce/commit/417acc785accf29bf68683028830670901c3e6d7))
* **readme:** license badge and section, contributing points to the guide ([bd1e8d0](https://github.com/NawfalRAZOUK7/Mini-E-Commerce/commit/bd1e8d0fd7e886104a8ccd70fa4d3ecce3ff1ff8))
* releases with release-please, its token, D43 ([a142b72](https://github.com/NawfalRAZOUK7/Mini-E-Commerce/commit/a142b7259b15f7fafbc224d7eb540d484b9503e5)), refs [#115](https://github.com/NawfalRAZOUK7/Mini-E-Commerce/issues/115)
* roadmap of the released versions, index, measures in D41 and D42 ([bce66f6](https://github.com/NawfalRAZOUK7/Mini-E-Commerce/commit/bce66f604a4226dfec7e0ed7c29b1be1fde13b9a)), refs [#117](https://github.com/NawfalRAZOUK7/Mini-E-Commerce/issues/117) [#24](https://github.com/NawfalRAZOUK7/Mini-E-Commerce/issues/24)
* **runbook:** start, stop, update and what to do when an alert fires ([4e18409](https://github.com/NawfalRAZOUK7/Mini-E-Commerce/commit/4e18409fa946eec3027bba9e3a4d648ba8628e57))
* the backend runs on Node 26, in the README, the architecture and the C4 containers diagram ([89314b4](https://github.com/NawfalRAZOUK7/Mini-E-Commerce/commit/89314b46c177f45f65c95edc3424bbca7dbb543f))


### Tests

* **e2e:** axe on the main pages of each role, light and dark ([c0e0fec](https://github.com/NawfalRAZOUK7/Mini-E-Commerce/commit/c0e0fec252e90ed29cee7d774b1e0028d2f1f1ed))
* **e2e:** cy.checkA11y with axe-core, WCAG 2.1 AA ([230c159](https://github.com/NawfalRAZOUK7/Mini-E-Commerce/commit/230c159e5253d688dd877d186b422845f6d870ad))
* k6 load test of the catalog, the login and the checkout ([ad7a8ee](https://github.com/NawfalRAZOUK7/Mini-E-Commerce/commit/ad7a8ee73abcd008181b8916c10b89cc38b0f58c))


### CI/CD

* build the images once, scan and test these same images ([4169fd0](https://github.com/NawfalRAZOUK7/Mini-E-Commerce/commit/4169fd09ad74a5b6a7b4b0509f38f4c94898958d))
* Dependabot merge commits without the title of the PR in their body ([20eab7b](https://github.com/NawfalRAZOUK7/Mini-E-Commerce/commit/20eab7ba6ca8d6759daaea8d94c4f7bbccd1adf4))
* docker-compose.ci.yml, the database of the CI in memory ([4b2b145](https://github.com/NawfalRAZOUK7/Mini-E-Commerce/commit/4b2b1451d566754286a804644e4185b5f977cc04))
* Lighthouse CI on the home page and the catalog, minimum scores ([c136b7b](https://github.com/NawfalRAZOUK7/Mini-E-Commerce/commit/c136b7bed82128f8732e863d7a7c4d739ab4551c))
* Load test workflow, by hand ([d522b80](https://github.com/NawfalRAZOUK7/Mini-E-Commerce/commit/d522b80e773b76c2752892c239a51e815f3361b4))
* Release Please workflow, the release starts Release images ([e3adac7](https://github.com/NawfalRAZOUK7/Mini-E-Commerce/commit/e3adac74d4aac844ea627369571d2d916cf93b95))
* **release:** release-please keeps the version of CITATION.cff up to date ([fa1ed06](https://github.com/NawfalRAZOUK7/Mini-E-Commerce/commit/fa1ed06dc824d4e33df8f86c6ebd69aac3511740))
* start-stack and stack-logs actions ([7befe70](https://github.com/NawfalRAZOUK7/Mini-E-Commerce/commit/7befe70679d0b22919dc19a9266fff26f4ed7a79))


### Build and dependencies

* **deps:** bump grafana/grafana ([23d0406](https://github.com/NawfalRAZOUK7/Mini-E-Commerce/commit/23d0406056c245c890387e5bbd7dfd0f709f8894))
* **deps:** bump the minor-and-patch group in /backend with 10 updates ([2cbef53](https://github.com/NawfalRAZOUK7/Mini-E-Commerce/commit/2cbef5319acda3b4828a8429e84b97568dafa978))
* release-please config, one version for the repository, next one 1.0.0 ([a0c4d2f](https://github.com/NawfalRAZOUK7/Mini-E-Commerce/commit/a0c4d2f194b1fdf08557f4eadbcca441641c6069))

# Security policy

## Report a vulnerability

Do not open a public issue. Report it privately on GitHub:
**Security** tab → **Report a vulnerability**
(<https://github.com/NawfalRAZOUK7/Mini-E-Commerce/security/advisories/new>).

Say what is affected (page, API route, image), how to reproduce it, and what an attacker can do.
Never include a real password, token or customer data.

## Supported versions

Only the latest release (and `main`) receive fixes.

## What protects the project

- Dependencies: Dependabot alerts and security updates, Dependency Review on every pull request,
  `npm audit` in the CI ([README](README.md#continuous-integration)).
- Secrets: gitleaks on the whole history, GitHub secret scanning with push protection.
- Images: Trivy scan of both images on every pull request, every night and before a release.
- Application: security headers and CSP, strict CORS, rate limit on login and register, JWT,
  roles checked by the API ([decisions](docs/conception/09-decisions.md), D23 and D24).

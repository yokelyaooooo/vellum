# Security Policy

## Reporting a Vulnerability

Please do not open a public issue for security vulnerabilities (such as contract bypass, secret-leak evasion, or sandbox escapes).

Report privately to the repository maintainers with:
- Affected module and version (`txact v0.2.x`)
- Minimal reproducible proof-of-concept
- Expected vs. actual gate behavior

## Built-In Safety Defaults

- `check_policy_tier()` flags hardcoded secrets and disallowed dynamic execution calls (`eval`, `exec`, `os.system`, `shutil.rmtree`).
- The local Web GUI binds to `127.0.0.1` by default.

# Security policy

Code Doctor treats its own acquisition, evidence, and verification paths as part of the threat model. The repository is private and the public service is an evaluation preview, but responsible reports are welcome.

## Supported surface

Security fixes target the current `main` branch and the most recent production deployment. Older previews and superseded commits are not supported.

The public preview is intentionally bounded:

- paste mode accepts only user-supplied response material;
- live acquisition is limited to the exact committed demonstration target;
- no account or durable inspection history is provided;
- a check or signed record is not a security, privacy, legal, or compliance certification.

See the public `/security`, `/privacy`, and `/terms` pages for the user-facing limits.

## Report a vulnerability

Email **anchit.jain@berkeley.edu**. Include:

- the affected route, commit, or deployment URL;
- the approximate observation time and timezone;
- a minimal, non-destructive reproduction;
- expected and observed behavior; and
- any evidence needed to understand impact, with secrets and personal data removed.

Please do not open a public issue for a vulnerability. Do not send passwords, private keys, customer records, or live exploit payloads. Reports are acknowledged and prioritized on a best-effort basis; this preview does not promise an incident-response SLA or bounty.

## Safe research boundaries

Use only systems and data you own or are explicitly authorized to test. Do not perform denial of service, social engineering, persistence, destructive actions, broad crawling, or access to another person's data. Stop when a minimal reproduction is established.

Good-faith research within these boundaries is appreciated. This policy does not authorize testing of third-party infrastructure providers or waive terms that apply to their services.

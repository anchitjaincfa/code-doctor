# Code Doctor

Code Doctor is a proof-carrying public-surface inspection product for software owners who cannot independently audit their applications. It separates what was observed, what was not observed, and what could not be checked. It never describes a bounded check as a security certification.

The project also contains an isolated Token Saver Lab: a deterministic task router that demonstrates how model choice can honor capability floors without influencing security findings.

## Product principles

- Scope leads; results follow.
- No claim without evidence, freshness, and a versioned check definition.
- Incomplete work never produces a clean claim.
- Unknown, high-consequence surfaces appear before observed coverage.
- Commerce cannot influence the check catalog, applicable universe, ordering, or copy.
- Real and illustrative data use disjoint factories and route namespaces.
- Authorization precedes network acquisition.
- No claim-bearing badge, no green result state, and no numeric security grade.

See [PLAN.md](PLAN.md) for the architecture, threat model, release gates, and explicit roadmap.

## Development

This repository is built and verified on GitHub Actions and Vercel. The original implementation is intentionally remote-only: no project checkout or build artifact is created on the owner's computer.

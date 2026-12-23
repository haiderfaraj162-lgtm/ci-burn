## Summary

<!-- Describe what this PR changes and why. -->

Closes #

## Change Type

- [ ] New static analysis rule (`CB###`)
- [ ] Bug fix / false-positive fix
- [ ] GitHub Actions runner pricing / SKU update (`src/pricing.ts`)
- [ ] Live profiler / reporter / CLI / GitHub Action improvement
- [ ] Documentation / tests / maintenance

## Rule Details (fill in for new or updated rules)

- **Rule ID:** `CB___`
- **Category:** `billing` | `speed` | `storage` | `reliability`
- **Default Severity:** `error` | `warning` | `info`
- **False-positive guards tested:** <!-- e.g., reusable workflow jobs, alternative cache steps, inline ignore comment -->

## Verification Checklist

- [ ] `npm run typecheck` passes
- [ ] `npm test` passes (includes positive, negative, and edge-case tests)
- [ ] `npm run build` succeeds cleanly
- [ ] No new runtime dependencies added (or approved in linked issue)
- [ ] Updated `README.md` and `CHANGELOG.md` (`[Unreleased]`) where applicable
- [ ] No real tokens, secrets, or private repository data in fixtures or tests

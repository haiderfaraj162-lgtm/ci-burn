# Security Policy

## Supported Versions

We actively maintain and publish security fixes for the current major release line:

| Version | Supported |
| --- | --- |
| `1.x` | :white_check_mark: Supported |
| `< 1.0` | :x: Not supported |

---

## Privacy, Network Scope & Trust Model

`ci-burn` is designed for safe execution on proprietary repositories and CI runners:

- **Static Mode (default):** Runs **100% locally and completely offline**. It reads `.github/workflows/*.{yml,yaml}` files from disk, parses them in-memory, and writes diagnostics to stdout/file. It makes **zero network calls**, collects **zero telemetry**, and never sends workflow files to any external service.
- **Live Mode (`--live`):** Connects **only** to the official GitHub REST API (`https://api.github.com`) to read workflow run/job timing metadata.
  - Requires only **read-only `actions:read`** scope (via `GITHUB_TOKEN` or `gh auth token`).
  - Never modifies repository settings, workflows, runs, or secrets.
  - Never transmits your workflow files, source code, or billing summary to any third-party server.
  - Never writes authentication tokens to disk, diagnostic reports, or SARIF output.
- **Minimal Supply Chain:** `ci-burn` ships with a single runtime dependency (`yaml`) to keep transitive attack surface as small as possible.

---

## Reporting a Vulnerability

**Please do NOT report security vulnerabilities via public GitHub issues, pull requests, or discussions.**

Instead, please report them privately through **GitHub Security Advisories**:

1. Navigate to the repository's **Security** tab.
2. Click **"Report a vulnerability"** (`https://github.com/haiderfaraj162-lgtm/ci-burn/security/advisories/new`).
3. Provide as much detail as possible:
   - Affected `ci-burn` version and Node.js version
   - Mode affected (`static`, `--live`, GitHub Action `action.yml`, or programmatic API)
   - Minimal reproduction steps or proof-of-concept workflow YAML
   - Potential security impact and any suggested remediation

### Examples of In-Scope Vulnerabilities

- Authentication token leakage in stdout, stderr, JSON, Markdown, or SARIF output
- Command injection or workflow expression injection in `action.yml` or CLI helpers
- Arbitrary code execution, prototype pollution, or algorithmic complexity DoS when parsing untrusted/malformed YAML workflows
- Unintended network requests or SSRF when running `--live` mode

---

## Response SLA & Disclosure Process

We take all security reports seriously and commit to the following timeline:

- **Acknowledgment:** Within **48 hours** of receiving your report.
- **Initial Assessment & Triage:** Within **5 business days**, confirming reproducibility, severity, and a target fix timeline.
- **Fix & Coordinated Disclosure:** Once verified, we will prepare a patch release (`1.x.y`), publish a GitHub Security Advisory (requesting a CVE when appropriate), and credit you in the advisory unless you prefer to remain anonymous.

Thank you for helping keep `ci-burn` and its users safe.

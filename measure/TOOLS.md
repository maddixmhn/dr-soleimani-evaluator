# Project measurements

Run from an empty output directory with Node 22 or newer. Give the CLI a directory, a public HTTPS clone URL ending in .git, or an HTTPS page. Only literal loopback also permits HTTP. A remote page gets one HEAD request. No redirects or remote load. Use only sites you control.

The December account index records recent activity for [hyperfine](https://github.com/sharkdp/hyperfine) (Apache option), [Trivy](https://github.com/aquasecurity/trivy) (Apache) and [k6](https://github.com/grafana/k6) (AGPL). None is bundled. Avoid database downloads, remote browser execution and extra installations. Lighthouse, Semgrep and scc are deferred. They are not run here.

[Git](https://git-scm.com/) runs separately (GPLv2). Check the binary digest before use. The supplied Mac pin covers the launcher. Linux CI records its own runner digest. [Node](https://github.com/nodejs/node) (MIT with third-party notices) supplies timing and HTTP. CI resolves the Node image once per job and uses its immutable digest for every trial. Runner-derived hashes establish repeatability within a job only. No project mount or dependency install. Only tracked files enter the container via git archive. A failed npm test can mean missing dependencies.

Security reads package-lock.json, requirements.txt (pinned lines), Cargo.lock and go.mod and asks the open [advisory database of GitHub](https://github.com/advisories), the source behind Dependabot, which of these versions have a published vulnerability. OSV would serve as well but refuses some countries, and one source everywhere keeps reports comparable. Without an account it answers 60 questions an hour. Only package names and versions are sent; XRAY_OFFLINE=1 sends nothing and leaves the row unknown. Zero means no published match, not that the code is safe. Upkeep uses days since HEAD as a review prompt. Activity alone cannot establish quality or repair time.

After one warm-up, nine independent continuous observations give a conservative median interval from order statistics two through eight (96.09% coverage). Shared caches and correlated requests can invalidate independence. CV uses sample standard deviation. Lower is preferable. Threshold pairs are inclusive A and B limits, then C. Priorities are teaching assumptions about impact, not predicted time savings.

Use a numeric loopback host (127.0.0.1 or [::1]) for a sequential HEAD test at 1, 2 and 4 requests per second. The knee requires less than 20% throughput growth and over 50% median latency growth. Compare observed client occupancy sampled every 7 ms with throughput times mean latency. A gap over 0.10 invalidates the final load grade. This cannot identify server CPU or database saturation.

The lockfile check reads the working copy. Container tests use HEAD. Use a clean tree to align them. Times include container startup. Do not compare unrelated suites or hardware.

Run the browser check with PW pointing to an existing Playwright module and CHROME pointing to a compatible browser executable, using `node measure/browser.cjs`. Screenshots go in .proof.

# Strata · AWS cloud cost optimizer

José Horta · AD371 Application Architecture · Week 09

[Open the calculator](https://week09-finops-cost-optimizer-beta.vercel.app/) · [Architecture](https://week09-finops-cost-optimizer-beta.vercel.app/#architecture) · [Pricing audit](https://week09-finops-cost-optimizer-beta.vercel.app/#audit)

For a media catalog serving 15 million API calls a month, the model estimates **$1,551.29/month** today and **$973.55/month** with five changes. The difference is **$577.74/month (37.24%)**, or $6,932.88 over twelve identical months. The cost per 10,000 requests falls from $1.034 to $0.649. The monthly cost divided by average daily active users falls from $0.0310 to $0.0195.

The app opens with all changes enabled for comparison. Select **Reset** to restore the original workload with all switches off. Click a chart group or expand a row to inspect the underlying bill. **Edit workload** changes demand in both cases. The chart can show annual values while the invoice and CSV remain monthly.

## Architecture and baseline workload

The hypothetical API serves 50,000 daily users in US East (N. Virginia). Pricing uses 730 hours and 1,024 GB per TB. Clients browse catalog records and download data. Private Linux instances also fetch media and software dependencies. The starting system has no cache.

```mermaid
flowchart TD
    C["API clients"] --> L["Public application load balancer"]
    L --> A["Zone A · 2 EC2 instances"]
    L --> B["Zone B · 2 EC2 instances"]
    A --> D["Aurora PostgreSQL · writer A and reader B"]
    B --> D
    A --> N1["NAT A"]
    B --> N2["NAT B"]
    N1 --> S["Regional S3 bucket"]
    N2 --> S
    N1 --> T["External downloads"]
    N2 --> T
```

The ALB returns internet responses directly. The two NAT gateways process 3,072 GB of separate traffic. Same-region S3 accounts for 2,304 GB, with the rest coming from third-party downloads. Both gateways stay in place when the S3 route changes.

| Category | Baseline bill of materials | Monthly baseline | Optimized |
| --- | --- | ---: | ---: |
| Compute | Four m5.xlarge instances at 18% average CPU, four 30 GiB gp3 disks | $570.24 | $289.92 |
| Database | Two Aurora Serverless v2 nodes averaging 2 ACUs each, 500 GB of storage and 100M I/Os | $420.40 | $332.80 |
| Network | Two NAT gateways, four public IPv4 addresses, 512 GB between EC2 peers and 256 GB of cross-zone Aurora traffic | $231.34 | $127.66 |
| Delivery | Public ALB, 15 GB inbound, 2,048 GB outbound and 100 GB of available shared allowance | $208.25 | $127.97 |
| Storage | 5,120 GB S3 Standard, 500K PUTs and 2M GETs | $121.06 | $95.20 |
| **Total** | | **$1,551.29** | **$973.55** |

[All 18 line items, formulas, AWS sources and calculator inputs](docs/pricing.md) are documented separately. Click **Pricing audit** in the app for a shorter reconciliation.

## Optimization strategy

Each percentage below uses the full baseline as the denominator. Rounded percentages can differ by 0.01 percentage points from their total. The reductions are forecasts for the default traffic mix.

| Change | Trade-off and SLA check | Monthly savings | % of baseline |
| --- | --- | ---: | ---: |
| Keep four instances and switch to m5.large | CPU and RAM per node halve. Load-test memory and p95 latency during a zone failure before rollout. | $280.32 | 18.07% |
| Lower the Aurora floor to 1 ACU | Assumes 1 ACU for half the month and 2 for the rest. Retain both nodes. Test scale-up time, reader promotion and reconnects. | $87.60 | 5.65% |
| Add a regional S3 gateway endpoint | Bypass 75% of NAT volume. Check route tables, bucket policy and access from each private subnet. | $103.68 | 6.68% |
| Compress eligible API responses | Assumes a 40% byte reduction. Apply it before the shared allowance and recalculate ALB usage. Measure extra CPU after resizing. | $80.28 | 5.18% |
| Tier eligible cold originals to S3 Standard-IA | Move 50% with transition fees included. Check the minimum duration, object size and future retrieval costs. | $25.86 | 1.67% |
| **Combined** | **Same instance count, two zones and a live database reader** | **$577.74** | **37.24%** |

**Rollout decision.** Start with the S3 endpoint. It removes a measurable fee without reducing compute headroom. Then test response compression and resizing together. At constant load, 18% average CPU could rise to about 36% with smaller machines and roughly 72% during a one-zone outage. That arithmetic omits bursts and compression overhead. A production rollout would require a peak-load test, a failover rehearsal and a canary. Revert the change if sustained p95 latency exceeds 250 ms or errors threaten the proposed monthly 99.9% availability objective. The web tests below verify calculator behavior only.

## Run locally

The app uses HTML, CSS and plain JavaScript with bundled fonts. There are no runtime packages, build step, API keys or AWS credentials. From the repository root, run the following command with Python 3.

```bash
python3 -m http.server 8000 --bind 127.0.0.1 --directory public
```

Open [localhost:8000](http://127.0.0.1:8000). Opening `public/index.html` directly also works. The static Vercel configuration serves only `public/`. The calculator keeps edits in memory and generates CSV files in the browser.

### Repeat the tests

Use Node.js 20 or later for the model suite. The browser suite needs Python 3.10 or later and Playwright. It starts its own local HTTP server on an available port.

```bash
node --test tests/model.test.js
python3 -m venv .venv
source .venv/bin/activate
python3 -m pip install -r tests/requirements.txt
python3 -m playwright install chromium
python3 tests/browser.py
```

If Chromium is already installed, set `CHROMIUM_PATH` to its executable. The test runner will use that binary.

## QA summary

- [x] **Calculations.** All 10 Node tests passed, including 18 line amounts and all 32 switch combinations across seven workloads. $973.55 + $577.74 = $1,551.29.
- [x] **Interaction.** Each switch, reset, the annual chart, unit switch, detail rows and CSV download were exercised without a page reload.
- [x] **Boundaries.** All six numeric controls were tested with negative, blank, maximum and out-of-range values. Zero traffic preserves fixed costs and gives an undefined unit cost, shown as a dash. The DAU control accepts 10,000,000.
- [x] **Layout.** Eight Chromium viewports passed, from 320 × 700 to 1920 × 1080. Checks cover chart labels, table rows, editor controls, headers and horizontal overflow.
- [x] **Console and network.** The isolated browser run produced no errors, warnings, failed requests or missing assets. A separate production check confirmed public access, reset, S3 savings and the audit view.

[QA evidence and reproduction steps](docs/qa.md) include exact sizes, local timings and the separate browser-extension observation from the production check.

## AI disclosure and prompt appendix

OpenAI ChatGPT (Codex) assisted with the first estimate, implementation, pricing research, tests and documentation. The [initial draft](docs/draft.md) included four compute instances, both Aurora nodes, shared storage and S3 requests. It priced two NAT gateways at **$65.70** and omitted **$138.24** in data processing. In the AWS Pricing Calculator, the same two zonal gateways processing 1,536 GB apiece cost **$203.94** together. The audit also added gp3 disks, ALB, IPv4 and cross-zone charges, then applied the available 100 GB allowance. The net change from the initial estimate was **+$199.17**.

The assignment supplied the following prompt inside a Markdown brief. [The prompt log](docs/prompt.md) preserves the supplied text. The implemented case uses fixed-performance M5 instances and a two-node Aurora PostgreSQL cluster. The illustrative 2,000 provisioned IOPS figure does not apply to Aurora Standard, which bills for actual I/O operations.

<details>
<summary>Exact embedded prompt</summary>

~~~text
Act as a senior Cloud Solutions Architect and FinOps specialist. I need to model and optimize the monthly cloud infrastructure costs for a web application hosted on [AWS/GCP/Azure].



The Baseline Application Profile:

\- Compute: 4x always-on VMs (e.g., t3.xlarge / 4 vCPU, 16GB RAM) running On-Demand at \~18% average CPU utilization.

\- Database: 1x Multi-AZ Managed PostgreSQL instance (e.g., db.m5.large, 2 vCPU, 8GB RAM, 500GB GP3 SSD, 2000 provisioned IOPS).

\- Networking & Egress: Public NAT Gateway processing 3 TB/month of outbound traffic, plus 2 TB/month internet egress.

\- Storage: 5 TB of S3 Standard object storage receiving 500,000 PUT requests and 2,000,000 GET requests monthly.

\- Caching: None currently implemented.



Deliverables:

1. A detailed monthly cost breakdown table showing line-item estimates for Compute, Database, Networking, and Storage.
2. An Architectural Optimization Plan detailing at least 4 specific changes (e.g., Compute Right-Sizing + 1-Year Savings Plan, introducing a Redis cache to downscale DB, adding a CDN/VPC Endpoint to slash NAT data fees, and implementing S3 lifecycle policies).
3. An Interactive Web Application / Cost Calculator (HTML/JS/React or Python Streamlit):

   - Allows users to toggle optimization levers (e.g., switch On-Demand to Savings Plan, toggle CDN/VPC endpoints on/off, adjust database instance sizes).

   - Dynamically recalculates and displays: Monthly Baseline Cost, Optimized Cost, Total Dollar Savings, and Percentage Saved.

   - Includes a visual comparison chart (bar or breakdown).



Provide the code for the web application, the mathematical formulas used, and the line-item pricing assumptions.
~~~

</details>

The bundled Inter font subsets are distributed under the [SIL Open Font License](public/OFL.txt).

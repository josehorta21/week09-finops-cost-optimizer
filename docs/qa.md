# QA results · December 11, 2026

The model and UI were tested independently. Test data is synthetic. The local suite serves the same static files used for the production deployment.

## Financial checks

**10 Node tests passed** under Node 24.24.0. The tests use fixed cent-level expectations alongside invariant checks, so a balanced but incorrect bill can still fail.

| Case | Expected and observed |
| --- | --- |
| Reset | Both columns show $1,551.29 and all five optimizations are off |
| Enable compute, Aurora, endpoint, compression and tiering in order | $1,270.97 → $1,183.37 → $1,079.69 → $999.41 → $973.55 |
| All enabled | $577.74 saved, 37.24%, annual run rate of $6,932.88 saved |
| 32 switch combinations × 7 workloads | All 224 scenarios reconcile with finite, nonnegative line items |
| AWS VPC check | $203.94 NAT + $14.60 IPv4 + $10.24 peer transfer + $184.32 gross internet = $413.10 |
| 150 GB egress with full allowance | Compression leaves 90 GB. The paid internet volume is zero. ALB processing still costs money. |
| Zero traffic with default stored footprint | $1,185.13 baseline and $791.35 optimized. Neither unit metric divides by zero. |
| All six inputs at maximum | $6,126.29 baseline and $3,370.40 optimized. This tests input handling only. |
| Invalid inputs | Negative and empty values normalize to zero. Fractional values round. Oversized numbers clamp to the control maximum. |
| Data safeguards | Both database nodes remain billed. Lifecycle transitions have their own positive cost. |

## Browser evidence

Python Playwright 1.62.0 and Chromium 149.0.7827.0 ran the same interaction sequence in eight fresh contexts. The three smallest viewports used mobile and touch emulation. This is one run on a local HTTP server. Values below are navigation load-event timings, not public network performance guarantees.

| Viewport | Load event | HTTP responses | Console warnings / errors | Result |
| --- | ---: | ---: | --- | --- |
| 1920 × 1080 | 89 ms | 7 | 0 / 0 | Pass |
| 1440 × 900 | 63 ms | 7 | 0 / 0 | Pass |
| 1024 × 768 | 57 ms | 7 | 0 / 0 | Pass |
| 900 × 768 | 54 ms | 7 | 0 / 0 | Pass |
| 768 × 1024 | 60 ms | 7 | 0 / 0 | Pass |
| 390 × 844 | 53 ms | 7 | 0 / 0 | Pass |
| 360 × 800 | 52 ms | 7 | 0 / 0 | Pass |
| 320 × 700 | 50 ms | 7 | 0 / 0 | Pass |

The [browser runner](../tests/browser.py) verified the document, two scripts, stylesheet, two local fonts and SVG. No request failed and no response returned 400 or higher. Assertions check for overflow, overlapping siblings, colliding bar labels, invalid numbers, re-navigation, missing controls and incorrect CSV totals. All 18 line items were expanded. A visual review also covered the mobile and desktop pages.

**Production smoke check.** The [public site](https://week09-finops-cost-optimizer-beta.vercel.app/) returned HTTP 200 and loaded without a login. Reset displayed $0.00 savings. The S3 switch alone reduced cost to $1,447.61. The audit displayed $203.94 in NAT charges. The remote browser reported metadata errors from a Chrome extension. The app origin emitted no warnings or errors. The isolated run above used a clean browser.

## Repeat a short manual check

1. Open the public calculator in a browser profile without extensions. Click **Reset** and turn each switch on in the order listed above. Compare the running values and expand **Network**.
2. Select **Edit workload**. Move the egress slider to each end, try a negative number and press Tab. Enter 10,000,000 users. Choose **Zero traffic** and **Done**. Confirm the dash and ongoing fixed cost.
3. Select **Reset** followed by **Enable all**. Open browser developer tools and use a 390 × 844 viewport. Inspect the chart, switches and cost detail. Return to desktop.
4. With the Network panel open, reload once. Check the statuses and inspect the Console. Record the actual result. Browser extension messages should be distinguished from application errors.
5. Select **Export CSV**. The monthly total row should contain 1551.29, 973.55 and 577.74.

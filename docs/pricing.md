# AWS price audit and calculation notes

**Scope.** US East (N. Virginia), us-east-1, December 11, 2026. All rates are in USD. The projection uses a 730-hour month, Linux On-Demand pricing, 1 TB = 1,024 GB and no private discounts. It represents a hypothetical media catalog. The static calculator itself runs on Vercel and provisions no AWS infrastructure.

## What changed after verification

| Reconciliation | Change | Running monthly cost |
| --- | ---: | ---: |
| [AI first pass](draft.md) | | $1,352.12 |
| Add 3,072 GB processed by NAT | +$138.24 | $1,490.36 |
| Add the ALB and its capacity | +$32.93 | $1,523.29 |
| Count two ALB addresses and two NAT addresses | +$14.60 | $1,537.89 |
| Bill cross-zone peer traffic and EC2 access to Aurora | +$12.80 | $1,550.69 |
| Include four gp3 boot volumes | +$9.60 | $1,560.29 |
| Apply the available account-wide 100 GB allowance | −$9.00 | **$1,551.29** |

The original estimate captured both database nodes and the shared storage volume. It also kept S3 requests separate from bytes stored. Its biggest omission was NAT processing. Even traffic to a same-region S3 bucket can incur a NAT fee when the route traverses a gateway. The two NAT gateways remain necessary for other destinations. Removing one to save $32.85/month would compromise the resilience of outbound access.

### Reproducing the AWS calculator check

In the [AWS Pricing Calculator](https://calculator.aws/#/createCalculator/VPC), select **US East (N. Virginia)** under **Amazon Virtual Private Cloud (VPC)**. Use **Show calculations** on the following inputs. These figures were read from the interactive form. AWS treats the separate Regional NAT product as a distinct configuration and required extra fields for a saved quote. This project uses the displayed line items and does not include a saved AWS quote.

| Calculator item | Inputs | Observed monthly result |
| --- | --- | ---: |
| Standard zonal NAT | 2 gateways, 1,536 GB **per gateway**. No regional NAT in the design. | $203.94 |
| Public IPv4 | 4 in use | $14.60 |
| Intra-region data transfer | 512 GB, two billable EC2 endpoints | $10.24 |
| Outbound to internet | 2 TB before shared allowance | $184.32 |
| **VPC form total** | | **$413.10** |

The calculator view priced the entire 2 TB. The model subtracts $9 only if this workload can use the full shared 100 GB allowance. Toggle the allowance off to reproduce gross internet egress. Add $2.56 for the separate EC2-to-Aurora cross-zone path. This gives **$406.66** across all network and internet lines before adding the load balancer itself. The other services were cross-checked with AWS documentation and worked pricing examples below.

## Bill of materials

The 18 monthly amounts below are rounded to cents per row. In the app, selecting a chart group opens the corresponding detail rows. Inputs describing the volume of traffic or storage are distinct from the rates charged by AWS.

| Item | Baseline formula | All changes | Baseline | Optimized |
| --- | --- | --- | ---: | ---: |
| EC2 Linux | 4 × 730 × $0.192 | 4 × 730 × $0.096 | $560.64 | $280.32 |
| gp3 volumes | 4 × 30 GiB × $0.08 | Same | $9.60 | $9.60 |
| Aurora compute | 2 nodes × 730 × 2 ACUs × $0.12 | 1.5 average ACUs per node | $350.40 | $262.80 |
| Aurora Standard storage | 500 GB × $0.10 | Same shared volume | $50.00 | $50.00 |
| Aurora I/O | 100 million × $0.20/M | Same | $20.00 | $20.00 |
| NAT uptime | 2 × 730 × $0.045 | Both gateways remain | $65.70 | $65.70 |
| NAT processing | 3,072 GB × $0.045 | 768 GB × $0.045 | $138.24 | $34.56 |
| Public IPv4 | 4 × 730 × $0.005 | Same | $14.60 | $14.60 |
| Cross-zone EC2 peers | 512 GB × 2 ends × $0.01 | Same | $10.24 | $10.24 |
| Cross-zone database client | 256 GB × $0.01 | Same | $2.56 | $2.56 |
| Internet transfer | (2,048 − 100) GB × $0.09 | (1,228.8 − 100) GB × $0.09 | $175.32 | $101.59 |
| ALB | 730 × $0.0225 | Same | $16.43 | $16.43 |
| ALB capacity | 2,063 LCU-hours × $0.008 | 1,243.8 LCU-hours × $0.008 | $16.50 | $9.95 |
| S3 Standard | 5,120 GB × $0.023 | 2,560 GB × $0.023 | $117.76 | $58.88 |
| S3 Standard-IA | 0 GB | 2,560 GB × $0.0125 | $0.00 | $32.00 |
| Lifecycle transitions | 0 | 102,400 × $0.01/1K | $0.00 | $1.02 |
| S3 Standard PUT | 500,000 × $0.005/1K | Same | $2.50 | $2.50 |
| S3 Standard GET | 2,000,000 × $0.0004/1K | Same | $0.80 | $0.80 |
| **Monthly total** | | | **$1,551.29** | **$973.55** |

## Workload assumptions and formulas

- **User count** is a denominator. Requests, internet response GB, NAT GB, peer traffic and stored GB are independently editable. For example, increasing the user count while holding traffic fixed dilutes the per-user cost. Very large inputs test arithmetic, not fleet capacity.
- **Request mix.** Let `q = monthly requests / 15,000,000`. Aurora I/O is `100M × q`. EC2 client bytes across zones to the database are `256 GB × q`. Standard-tier operations are `500K × q` PUTs and `2M × q` GETs. Assume a steady 1 GB of inbound request data per million API calls. These ratios are estimates for the same workload mix.
- **Compute.** M5 avoids burst-credit accounting. Four m5.large machines preserve instance count while halving CPU and memory per machine. The model keeps one 30 GiB gp3 volume per instance and stays within included IOPS and throughput.
- **Aurora.** Model a Serverless v2 PostgreSQL-compatible writer and a failover reader. Lowering the capacity floor from 2 to 1 ACU could allow 365 hours at 1 ACU and 365 at 2 ACUs per node. The average becomes 1.5. This is a forecast. If memory pressure keeps both nodes at 2 ACUs, the $87.60 saving disappears. Keep scale-up capacity, backups within the included allowance and an eligible failover reader. Cluster replication does not incur the EC2 client charge.
- **Network.** Both private subnets use a NAT gateway in their own zone. S3 traffic represents 75% of processed bytes. The remaining 25% represents inbound third-party dependency downloads, with negligible outbound control bytes. Users receive API responses through the public ALB. They do not traverse NAT. Peer transfers count bytes flowing in either direction once, then bill each EC2 end. For Aurora access only the EC2-side regional charge is modeled.
- **Delivery.** `outbound = egressGB × (compression ? 0.60 : 1)`. `paid = max(0, outbound − availableAllowance)`. The price is $0.09 per paid GB within the first tier. With 150 GB of egress, 40% compression leaves 90 GB. If the 100 GB allowance is available the transfer line becomes zero. Applying a 40% discount to the old invoice would give an incorrect positive balance.
- **ALB capacity.** Assume uniform hourly demand, one new TLS connection per ten API calls, 30 seconds per connection, a standard key size, no mutual TLS and at most ten rules. For `c = requests / (730 × 3,600 × 10)` new connections per second, monthly LCU-hours are `730 × max(c / 25, 30 × c / 3,000, (outbound + requests / 1,000,000) / 730, 0)`. Actual billing uses each hour's maximum. A bursty workload may cost more.
- **S3.** The lifecycle scenario moves half the average footprint to Standard-IA. Assume 40 transitions per cold GB each month in steady state, objects over 128 KB, at least 30 days in IA and no routine retrievals of these originals. The hot copies serve all planned GETs. Retrieving 500 GB from the cold tier would add $5 plus request charges. At roughly 2,586 GB/month the retrieval charge alone offsets the default $25.86 benefit. Monitor access logs and revise the lifecycle filter if reads increase.
- **Boundaries.** Input caps of 10,240 GB internet egress and 51,200 GB S3 Standard keep the rates within the first tiers. The app clamps inputs, rounds to integers and displays an em dash for a zero denominator. Zero traffic leaves provisioned resources, stored data and the steady-state transition assumption in place.
- **Rounding.** The code rounds each nonnegative monthly line to the nearest cent, then adds integer cents. `Savings = baseline − optimized`, `savings % = 100 × savings / baseline`, `cost per 10K = monthly USD × 10,000 / requests` and `cost per DAU = monthly USD / average daily users`. Annual values multiply monthly amounts by 12. The monthly baseline is always positive.
- **Scope.** Prices are a snapshot. Taxes, support plans, negotiated discounts, extra backups, DNS, monitoring, logging, engineering time, migration costs and incidental control traffic are excluded. The app does not retrieve account data. Verify rates and utilization again before an actual purchase.

## Official references

| Resource | Evidence |
| --- | --- |
| EC2 | [m5.xlarge rate](https://docs.aws.amazon.com/prescriptive-guidance/latest/optimize-costs-microsoft-workloads/right-size-selection.html) · [m5.large rate](https://docs.aws.amazon.com/AWSEC2/latest/UserGuide/ec2-fleet-examples.html) · [M5 specifications](https://aws.amazon.com/ec2/instance-types/m5/) |
| EBS | [gp3 billing](https://aws.amazon.com/ebs/pricing/) · [N. Virginia pricing example](https://aws.amazon.com/blogs/storage/migrate-your-amazon-ebs-volumes-from-gp2-to-gp3-and-save-up-to-20-on-costs/) |
| Database | [Aurora Standard pricing, transfer and worked examples](https://aws.amazon.com/rds/aurora/pricing/) |
| NAT and IPv4 | [Amazon VPC](https://aws.amazon.com/vpc/pricing/) · [Two-AZ us-east-1 example](https://aws.amazon.com/blogs/networking-and-content-delivery/identify-and-optimize-public-ipv4-address-usage-on-aws/) · [S3 gateway endpoints](https://docs.aws.amazon.com/vpc/latest/privatelink/vpc-endpoints-s3.html) |
| Internet and ALB | [EC2 On-Demand transfer allowance](https://aws.amazon.com/ec2/pricing/on-demand/) · [ALB pricing and LCU dimensions](https://aws.amazon.com/elasticloadbalancing/pricing/) |
| Storage | [S3 pricing](https://aws.amazon.com/s3/pricing/) · [Standard and request rates](https://docs.aws.amazon.com/solutions/latest/automated-security-response-on-aws/cost.html) · [IA storage and retrieval](https://aws.amazon.com/blogs/aws/aws-storage-update-new-lower-cost-s3-storage-option-glacier-price-reduction/) · [Lifecycle costs](https://aws.amazon.com/blogs/storage/analyze-access-patterns-and-use-the-most-cost-effective-amazon-s3-storage-class/) |

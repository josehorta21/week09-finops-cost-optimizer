# Initial AI estimate · before the pricing audit

Working case for the Week 09 assignment. This preliminary model is kept for comparison. It uses US East (N. Virginia), 730 hours, Linux On-Demand, 50,000 daily users, 15 million API calls, 5,120 GB of objects, and a 500 GB PostgreSQL cluster.

| Category | First-pass basis | Monthly USD |
| --- | --- | ---: |
| Compute | 4 m5.xlarge × 730 × $0.192 | 560.64 |
| Aurora PostgreSQL | 2 instances averaging 2 ACUs each × 730 × $0.12 + 500 GB × $0.10 + 100M I/Os × $0.20/M | 420.40 |
| NAT | 2 gateways × 730 × $0.045 | 65.70 |
| Internet | 2,048 GB × $0.09 | 184.32 |
| Object storage | 5,120 GB × $0.023 + 500,000 PUTs + 2,000,000 GETs | 121.06 |
| Total | | 1,352.12 |

Initial proposals were to halve the instance size, route storage through an S3 endpoint, compress responses and expire old files. The fleet runs across two zones. The endpoint still needs its financial impact modeled. Check network processing, traffic allowances, attached disks, public addressing and the load balancer before using these figures.

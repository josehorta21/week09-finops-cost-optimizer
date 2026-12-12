# Prompt log

OpenAI ChatGPT (Codex) received the Week 09 brief as one Markdown attachment. The block below reproduces its embedded prompt verbatim, including the provider placeholder and Markdown escapes. The same brief requested a vendor-price audit, responsive QA and a deployment. The README explains the selection of AWS, M5 and Aurora.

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

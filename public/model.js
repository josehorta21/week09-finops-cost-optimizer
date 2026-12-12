/* USD list prices for US East (N. Virginia). Evidence and assumptions in docs/pricing.md. */
(function (root) {
  'use strict';
  const rates = Object.freeze({
    xlarge: 0.192, large: 0.096, gp3: 0.08,
    acu: 0.12, dbStorage: 0.10, ioMillion: 0.20,
    natHour: 0.045, natGB: 0.045, ipv4: 0.005, regional: 0.01,
    egress: 0.09, albHour: 0.0225, lcuHour: 0.008,
    standard: 0.023, infrequent: 0.0125, putK: 0.005, getK: 0.0004, transitionK: 0.01
  });
  const HOURS = 730;
  const defaults = Object.freeze({
    users: 50000, requests: 15000000, egress: 2048, nat: 3072, cross: 512, storage: 5120, allowance: true
  });
  // Keep internet egress and S3 storage inside the first published tiers.
  const bounds = Object.freeze({
    users: 10000000, requests: 100000000, egress: 10240, nat: 51200, cross: 20480, storage: 51200
  });
  const keys = Object.freeze(['compute', 'database', 'endpoint', 'compression', 'lifecycle']);
  const names = Object.freeze(['Compute', 'Database', 'Network', 'Delivery', 'Storage']);
  const cents = amount => Math.round((amount + 1e-10) * 100);
  const sum = rows => rows.reduce((total, value) => total + value, 0);
  function normalize(raw = {}) {
    const work = {...defaults};
    for (const [key, max] of Object.entries(bounds)) {
      if (!(key in raw)) continue;
      const n = Number(raw[key]);
      work[key] = Number.isFinite(n) ? Math.round(Math.min(max, Math.max(0, n))) : 0;
    }
    if ('allowance' in raw) work.allowance = raw.allowance === true;
    return work;
  }

  function bill(work, flags) {
    const r = rates;
    const factor = work.requests / defaults.requests;
    const ec2 = flags.compute ? r.large : r.xlarge;
    const avgACU = flags.database ? (1 + 2) / 2 : 2;
    const processed = work.nat * (flags.endpoint ? 0.25 : 1);
    const outbound = work.egress * (flags.compression ? 0.6 : 1);
    const paidGB = Math.max(0, outbound - (work.allowance ? 100 : 0));
    // Uniform hours, 10 requests per new TLS connection, 30s connection life, <=10 rules.
    const connectionsPerSecond = work.requests / (HOURS * 3600 * 10);
    const lcuHours = HOURS * Math.max(
      connectionsPerSecond / 25,
      connectionsPerSecond * 30 / 3000,
      (outbound + work.requests / 1000000) / HOURS,
      0
    );
    const cold = flags.lifecycle ? work.storage * 0.5 : 0;
    const line = (label, formula, amount) => ({label, formula, cents: cents(amount)});
    const groups = [
      [
        line('EC2 Linux', '4 × 730 h × instance rate', 4 * HOURS * ec2),
        line('EBS gp3', '4 × 30 GiB × $0.08', 4 * 30 * r.gp3)
      ],
      [
        line('Aurora capacity', '2 nodes × 730 h × avg ACUs × $0.12', 2 * HOURS * avgACU * r.acu),
        line('Cluster storage', '500 GB × $0.10', 500 * r.dbStorage),
        line('Aurora I/O', '100M × request ratio × $0.20/M', 100 * factor * r.ioMillion)
      ],
      [
        line('NAT hours', '2 gateways × 730 h × $0.045', 2 * HOURS * r.natHour),
        line('NAT processing', 'GB via NAT × $0.045', processed * r.natGB),
        line('Public IPv4', '4 IPs × 730 h × $0.005', 4 * HOURS * r.ipv4),
        line('Cross-AZ EC2 peers', 'Peer GB × 2 sides × $0.01', work.cross * 2 * r.regional),
        line('Cross-AZ Aurora client', '256 GB × request ratio × $0.01', 256 * factor * r.regional)
      ],
      [
        line('Internet egress', 'Billable response GB × $0.09', paidGB * r.egress),
        line('ALB hours', '730 h × $0.0225', HOURS * r.albHour),
        line('ALB capacity', 'LCU-hours × $0.008', lcuHours * r.lcuHour)
      ],
      [
        line('S3 Standard', 'Hot GB × $0.023', (work.storage - cold) * r.standard),
        line('S3 Standard-IA', 'Cold GB × $0.0125', cold * r.infrequent),
        line('Lifecycle transitions', '40 per cold GB × $0.01/1K', cold * 40 / 1000 * r.transitionK),
        line('S3 PUT', '500K × request ratio × $0.005/1K', 500 * factor * r.putK),
        line('S3 GET', '2M × request ratio × $0.0004/1K', 2000 * factor * r.getK)
      ]
    ].map((lines, i) => ({
      name: names[i], key: keys[i], lines, cents: sum(lines.map(l => l.cents))
    }));
    return {groups, total: sum(groups.map(g => g.cents)), processed, outbound, paidGB, lcuHours, avgACU};
  }

  function compare(input = {}, switches = {}) {
    const work = normalize(input);
    const flags = Object.fromEntries(keys.map(k => [k, switches[k] === true]));
    const before = bill(work, {});
    const after = bill(work, flags);
    const opportunity = bill(work, Object.fromEntries(keys.map(k => [k, true])));
    const saved = before.total - after.total;
    const costPer = (n, scale = 1) => n > 0
      ? [before.total, after.total].map(amount => amount * scale / (100 * n)) : [null, null];
    return {
      work, flags, before, after, saved, percent: saved * 100 / before.total,
      per10k: costPer(work.requests, 10000), perUser: costPer(work.users),
      potential: Object.fromEntries(keys.map((k, i) => [k, before.groups[i].cents - opportunity.groups[i].cents]))
    };
  }
  const model = Object.freeze({rates, defaults, bounds, keys, names, normalize, compare});
  if (typeof module !== 'undefined' && module.exports) module.exports = model;
  else root.CloudModel = model;
})(globalThis);

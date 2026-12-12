'use strict';
const M = window.CloudModel;
const $ = id => document.getElementById(id);
const money = (value, digits = 2) => value === null ? '—' : value.toLocaleString('en-US', {
  style: 'currency', currency: 'USD', minimumFractionDigits: digits, maximumFractionDigits: digits
});
const dollars = cents => money(cents / 100);
const number = n => n.toLocaleString('en-US');
const compact = n => n >= 1000000 && n % 100000 === 0 ? (n / 1000000) + 'M' : number(n);
const put = (id, value) => { $(id).textContent = value; };

const glyphs = {
  dashboard: 'M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h7v7h-7z',
  network: 'M9 3h6v5H9z M3 16h6v5H3z M15 16h6v5h-6z M12 8v4H6v4M12 12h6v4',
  shield: 'M12 2 4 5v6c0 5 4 9 8 11 4-2 8-6 8-11V5z M8.5 11.5l2.5 2.5 4.5-5',
  users: 'M14 21v-1.5c0-3-2-4.5-5-4.5H7c-3 0-5 1.5-5 4.5V21 M12 7.5a4 4 0 1 1-8 0 4 4 0 0 1 8 0 M16 4a4 4 0 0 1 0 7.5M17 15c3 .4 5 1.5 5 5v1',
  activity: 'M2 12h5l3-9 4 18 3-9h5',
  clock: 'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0 M12 6v6l4 2',
  reset: 'M3 11a9 9 0 1 1 2 7 M3 4v7h7',
  sliders: 'M3 7h4m4 0h10M3 17h10m4 0h4M11 7a2 2 0 1 1-4 0 2 2 0 0 1 4 0M17 17a2 2 0 1 1-4 0 2 2 0 0 1 4 0',
  layers: 'm12 3 10 5-10 5L2 8z M2 12l10 5 10-5M2 16l10 5 10-5',
  target: 'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0 M17 12a5 5 0 1 1-10 0 5 5 0 1 1 10 0 M12 11v2',
  trend: 'm2 6 7 7 4-4 9 9M15 18h7v-7',
  swap: 'M3 8h17L16 4M21 16H4l4 4',
  calendar: 'M5 5h14a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2M3 10h18M8 3v4m8-4v4 M8 15h3',
  cpu: 'M5 5h14v14H5z M9 9h6v6H9z M9 2v3m6-3v3M9 19v3m6-3v3M2 9h3m-3 6h3m14-6h3m-3 6h3',
  database: 'M4 6c0-4.5 16-4.5 16 0s-16 4.5-16 0v12c0 4.5 16 4.5 16 0V6M4 12c0 4.5 16 4.5 16 0',
  globe: 'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0 M2 12h20 M12 2c-6 5-6 15 0 20 6-5 6-15 0-20',
  box: 'M3 7l9-5 9 5v10l-9 5-9-5z M3 7l9 5 9-5 M12 12v10M7.5 4.5l9 5',
  download: 'M12 3v12m-5-5 5 5 5-5M4 15v4a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-4',
  balance: 'M12 2v18m-6 1h12M3 6h18M6 6l-4 9h8zM18 6l-4 9h8z',
  arrow: 'M3 12h18m-7-7 7 7-7 7',
  info: 'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M12 11v5m0-9v.3',
  chevron:'m9 6 6 6-6 6',
  x:'M6 6l12 12M18 6 6 18'
};
const icon = name => `<svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="${glyphs[name]}"/></svg>`;
document.querySelectorAll('[data-icon]').forEach(el => { el.innerHTML = icon(el.dataset.icon); });

const options = [
  ['cpu', 'Right-size compute', 'm5.xlarge → m5.large'],
  ['database', 'Tune Aurora capacity', 'Lower the off-peak floor'],
  ['network', 'S3 gateway endpoint', 'Bypass NAT for S3 traffic'],
  ['globe', 'Compress responses', 'Reduce outbound data by 40%'],
  ['box', 'Tier cold storage', 'Move 50% to Standard-IA']
];
const sources = [
  ['Compute', 'https://docs.aws.amazon.com/prescriptive-guidance/latest/optimize-costs-microsoft-workloads/right-size-selection.html', 'Four m5.xlarge Linux instances at $0.192/hour. Right-sizing retains four m5.large instances at $0.096/hour. Each has a 30 GiB gp3 volume at $0.08/GiB-month.'],
  ['Database', 'https://aws.amazon.com/rds/aurora/pricing/', 'Aurora Standard costs $0.12 per ACU-hour, $0.10 per GB-month and $0.20 per million I/Os. The scenario assumes 2 ACUs per node, falling to 1 for half the month if demand allows. The reader stays online.'],
  ['Network', 'https://aws.amazon.com/vpc/pricing/', 'Two NAT gateways at $0.045/hour and $0.045/GB. The free S3 gateway endpoint removes 75% of processed bytes. Four IPv4 addresses cost $0.005/hour each.'],
  ['Transfer', 'https://aws.amazon.com/ec2/pricing/on-demand/', 'Internet egress costs $0.09/GB after any unused allowance. Compression acts before the allowance. Cross-zone EC2 traffic costs $0.01 per GB per side. EC2 clients also pay for 256 GB of cross-zone database traffic at the default request volume.'],
  ['Load balancer', 'https://aws.amazon.com/elasticloadbalancing/pricing/', 'One application load balancer at $0.0225/hour plus $0.008 per LCU-hour. The highest hourly dimension wins. At the default load, 2,048 GB of responses and 15 GB of requests drive this fee.'],
  ['Storage', 'https://aws.amazon.com/s3/pricing/', 'S3 Standard costs $0.023/GB-month and Standard-IA $0.0125. Budget 40 transitions per cold GB at $0.01/1K. Cold originals exceed 128 KB, stay at least 30 days and have no routine reads. Each GB retrieved from IA adds $0.01 plus requests. All modeled GET and PUT calls hit Standard at $0.0004 and $0.005 per 1K.']
];
$('sources').innerHTML = sources.map(([label, url, note]) =>
  `<div><a href="${url}" target="_blank" rel="noopener">${label} ↗</a><span>${note}</span></div>`).join('');

const setAll = on => Object.fromEntries(M.keys.map(k => [k, on]));
let workload = {...M.defaults};
let switches = setAll(true);
let months = 1;
let perUser = false;
let result;

$('levers').innerHTML = options.map(([glyph, label, note], i) =>
  `<label class="lever"><span class="tile t${i}">${icon(glyph)}</span>
    <span class="lever-name"><b>${label}</b><small>${note}</small></span>
    <span class="impact" id="impact-${i}"></span>
    <input type="checkbox" role="switch" id="toggle-${i}" aria-label="${label}" checked>
  </label>`).join('');
M.keys.forEach((key, i) => $('toggle-' + i).addEventListener('change', e => {
  switches[key] = e.target.checked;
  render();
}));

function drawChart() {
  const {before, after} = result;
  const high = Math.max(...before.groups.map(g => g.cents)) * months / 100;
  const step = [100, 150, 200, 250, 300, 400, 500, 750, 1000, 1250, 1500, 1750, 2000, 2500, 3000, 4000, 5000, 6000, 7500, 10000].find(n => n * 4 >= high) || 15000;
  const ticks = Array.from({length:5}, (_, i) => `<div class="grid-line" style="bottom:${i*25}%"><span>$${number(i*step)}</span></div>`).join('');
  const bars = before.groups.map(({name,cents}, i) => {
    const b = cents * months, o = after.groups[i].cents * months;
    const bar = n => `<span class="bar-column" style="height:${n / (4*step)}%"></span>`;
    return `<button class="group" aria-label="${name}. Baseline ${dollars(b)}. Optimized ${dollars(o)}. Savings ${dollars(b-o)}. Show category breakdown." data-row="${i}">
      ${bar(b)}${bar(o)}<span class="group-name">${name}</span>
      <span class="tip"><b>${name}</b><span>Baseline <b>${dollars(b)}</b></span><span>Optimized <b>${dollars(o)}</b></span><span>Saved <b>${dollars(b-o)}</b></span></span>
    </button>`;
  }).join('');
  $('chart').innerHTML = ticks + bars;
  $('chart').setAttribute('aria-label', (months === 1 ? 'Monthly' : 'Annual') + ' cost comparison in USD. Select a bar to inspect the monthly bill.');
}
$('chart').addEventListener('click', e => {
  const button = e.target.closest('[data-row]');
  if (!button) return;
  const row = $('row-' + button.dataset.row);
  row.open = true;
  row.querySelector('summary').focus({preventScroll:true});
  row.scrollIntoView({block:'center'});
});
document.querySelectorAll('[data-months]').forEach(button => button.addEventListener('click', () => {
  months = Number(button.dataset.months);
  document.querySelectorAll('[data-months]').forEach(b => b.setAttribute('aria-pressed', String(button === b)));
  drawChart();
}));

function drawTable() {
  const {before, after} = result;
  const expanded = new Set([...$('rows').querySelectorAll('[open]')].map(el => el.id));
  const cells = (a,b) => `<span>${dollars(a)}</span><span>${dollars(b)}</span><span class="gain">${dollars(a-b)}</span><span>${a ? ((a-b)*100/a).toFixed(1)+'%' : '—'}</span>`;
  $('rows').innerHTML = before.groups.map((g,i) => {
    const target = after.groups[i];
    const lines = g.lines.map((line,j) =>
      `<div class="table-row item"><span>${line.label}<small>${line.formula}</small></span>${cells(line.cents,target.lines[j].cents)}</div>`).join('');
    return `<details id="row-${i}" ${expanded.has('row-'+i)?'open':''}>
      <summary class="table-row"><span>${icon('chevron')}<span class="tile t${i}">${icon(options[i][0])}</span>${g.name}</span>${cells(g.cents,target.cents)}</summary>${lines}
    </details>`;
  }).join('');
  $('totals').innerHTML = '<span>Monthly total</span>' + cells(before.total,after.total);
}

function updateUnit() {
  const [base, opt] = perUser ? result.perUser : result.per10k;
  const digits = perUser ? 4 : 3;
  put('unit-label', perUser ? 'Cost per daily user' : 'Cost per 10K requests');
  put('unit', money(opt,digits));
  $('unit').classList.toggle('long', $('unit').textContent.length > 10);
  put('unit-base', base === null ? (perUser ? 'No daily users' : 'No requests') : money(base,digits) + ' baseline');
}
function render() {
  result = M.compare(workload,switches);
  const {before, after, saved, percent, potential} = result;
  const active = Object.values(switches).filter(Boolean).length;
  const monthly = [before.total, after.total, saved].map(dollars);
  ['baseline','optimized','savings'].forEach((id,i) => put(id,monthly[i]));
  ['pop-base','pop-opt','pop-save'].forEach((id,i) => put(id,monthly[i]));
  put('annual', dollars(saved*12));
  put('percent', percent.toFixed(2) + '%');
  put('users-label',number(workload.users));
  put('requests-label',compact(workload.requests));
  put('enabled', `${active} of 5 optimizations active`);
  put('all', active === M.keys.length ? 'Disable all' : 'Enable all');
  M.keys.forEach((key,i) => {
    const on = switches[key];
    $('toggle-'+i).checked = on;
    const impact = $('impact-'+i);
    impact.textContent = (on && potential[key] ? '−' : '') + dollars(potential[key]);
    impact.title = on ? 'Monthly savings' : 'Available monthly savings if enabled';
  });
  updateUnit();
  drawChart();
  drawTable();
}
$('all').addEventListener('click', () => {
  switches = setAll(!Object.values(switches).every(Boolean));
  render();
});
$('reset').addEventListener('click', () => {
  switches = setAll(false);
  workload = {...M.defaults};
  perUser = false;
  document.querySelectorAll('details[open]').forEach(el => { el.open = false; });
  document.querySelector('[data-months="1"]').click();
  render();
});
$('swap').addEventListener('click', () => { perUser = !perUser; updateUnit(); });

const fields = {
  users: 'Daily active users', requests: 'Monthly API requests', egress: 'Internet egress (GB)',
  nat: 'NAT traffic (GB)', cross: 'Cross-zone EC2 traffic (GB)', storage: 'S3 storage (GB)'
};
$('inputs').innerHTML = Object.entries(fields).map(([key,label]) =>
  `<div class="field"><label for="in-${key}">${label}</label>
    <input type="number" inputmode="numeric" id="in-${key}" min="0" max="${M.bounds[key]}" step="1">
    <input type="range" aria-label="${label} slider" id="range-${key}" min="0" max="${M.bounds[key]}" step="1">
    <small>0 – ${number(M.bounds[key])}</small></div>`).join('');
const limitText = 'Values are rounded to whole units and limited to each range.';
const sync = () => {
  for (const key of Object.keys(fields)) {
    $('in-'+key).value = $('range-'+key).value = workload[key];
  }
  $('allowance').checked = workload.allowance;
  put('constraint',limitText);
};
for (const key of Object.keys(fields)) {
  const field = $('in-'+key), range = $('range-'+key);
  const change = (value, slider) => {
    const safe = M.normalize({[key]: value})[key];
    workload[key] = safe;
    range.value = safe;
    if (slider) field.value = safe;
    put('constraint', value === '' || Number(value) !== safe ?
      fields[key] + ' will use ' + number(safe) + '.' : limitText);
    render();
  };
  field.addEventListener('input', () => change(field.value,false));
  field.addEventListener('blur', () => { field.value = workload[key]; put('constraint',limitText); });
  range.addEventListener('input', () => change(range.value,true));
}
$('allowance').addEventListener('change', e => { workload.allowance = e.target.checked; render(); });
$('zero').addEventListener('click', () => {
  Object.assign(workload,{users:0, requests:0, nat:0, cross:0, egress:0});
  sync(); render();
});
$('default').addEventListener('click', () => { workload = {...M.defaults}; sync(); render(); });
$('edit').addEventListener('click', () => { sync(); $('workload').showModal(); });
for (const id of ['close','done']) $(id).addEventListener('click', () => $('workload').close());

function csv() {
  const {before,after,saved,percent,per10k,perUser: dau} = result;
  const rows = [['Category','Item','Baseline USD','Optimized USD','Savings USD','Formula']];
  const amounts = (a,b) => [a,b,a-b].map(n => (n/100).toFixed(2));
  before.groups.forEach((g,i) => g.lines.forEach((l,j) => {
    rows.push([g.name,l.label,...amounts(l.cents,after.groups[i].lines[j].cents),l.formula]);
  }));
  rows.push(['Total','Monthly',...amounts(before.total,after.total)],['Reduction (%)',percent.toFixed(2)],
    ['Unit','Basis','Baseline USD','Optimized USD'],['Unit','Per 10K requests',...per10k],['Unit','Per daily user',...dau],
    [],['Workload','Value'],...Object.entries(workload),['Region','us-east-1'],['Hours',730],
    [],['Optimization','Enabled'],...M.keys.map((k,i)=>[options[i][1],switches[k]]));
  return rows.map(row => row.map(value => '"' + String(value ?? 'N/A').replaceAll('"','""') + '"').join(',')).join('\r\n');
}
$('export').addEventListener('click', () => {
  const url = URL.createObjectURL(new Blob(['\uFEFF',csv()],{type:'text/csv;charset=utf-8'}));
  const a = document.createElement('a');
  a.href = url;
  a.download = 'strata-monthly-costs.csv';
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 5000);
});
function route() {
  const page = ['architecture','audit'].includes(location.hash.slice(1)) ? location.hash.slice(1) : 'calculator';
  document.querySelectorAll('.page').forEach(el => { el.hidden = el.id !== 'page-' + page; });
  document.querySelectorAll('nav a').forEach(a => {
    if (a.hash === '#' + page) a.setAttribute('aria-current','page');
    else a.removeAttribute('aria-current');
  });
  document.title = $('page-' + page).querySelector('h1').textContent + ' · Strata';
  window.scrollTo(0,0);
}
window.addEventListener('hashchange', route);
render();
route();

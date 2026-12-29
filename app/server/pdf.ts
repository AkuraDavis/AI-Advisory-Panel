// The PDF: a compact US Letter layout on white, paginated in the page itself and printed by the installed Edge.
import { execFile } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { promisify } from 'node:util';
import { CATS, DISCLAIMER, citeParts, isLink, site, type Report } from '../shared/report';
import { APP } from './paths';

const exec = promisify(execFile);
const e = (s: unknown) => String(s ?? '').replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const cite = (s: string) => citeParts(s).map((part, i) => (i % 2 ? `<span class="c">[${e(part)}]</span>` : e(part))).join('');
const link = (url: string, label: string) => (isLink(url) ? `<a href="${e(url)}">${e(label || site(url))}</a>` : e(label));
const TONE: Record<string, string> = {
  'Ready to build': 'g', 'Test first': 'a', 'Rework first': 'r', 'Not advised': 'r',
  Agrees: 'g', 'Partly agrees': 'a', Disputes: 'r', Supported: 'g', Contradicted: 'r', Unverified: 'a',
};
const pill = (v: string) => `<span class="pill ${TONE[v] ?? 'n'}">${e(v)}</span>`;
const ul = (items: string[] = []) => `<ul>${items.map((i) => `<li>${cite(i)}</li>`).join('') || '<li>None</li>'}</ul>`;
const table = (head: string[], rows: string[][], widths: number[]) =>
  `<table class="t"><thead><tr>${head.map((h, i) => `<th scope="col" style="width:${widths[i]}%">${e(h)}</th>`).join('')}</tr></thead>` +
  `<tbody>${rows.map((r) => `<tr>${r.map((c) => `<td>${c}</td>`).join('')}</tr>`).join('')}</tbody></table>`;

/** Each block stays whole where it can; long lists and tables are split across pages by the paginator. */
export type Kind = 'report' | 'research';

function blocks(D: Report, kind: Kind): string {
  const B: string[] = [];
  const blk = (html: string, cls = '') => B.push(`<div class="b ${cls}">${html}</div>`);
  const h2 = (t: string, newPage = false) => blk(`<h2>${e(t)}</h2>`, `keep${newPage ? ' brk' : ''}`);
  const h3 = (t: string) => blk(`<h3>${e(t)}</h3>`, 'keep');
  if (kind === 'research') {
    blk(`<h1>${e(D.name)}: research</h1><div class="m">${e(D.one_liner)}</div><div class="m">${e(D.date)} · Findings and sources behind the panel report</div>`);
    blk(`<div class="box">Gathered by an AI researcher from web sources. Check anything important at its source.</div>`);
    const R = D.research;
    h2('What the research found');
    blk(ul(R.key_findings));
    h3('Your claims, checked');
    blk(table(['Claim', 'Finding', 'Status', 'Source'], R.claims.map((c) => [e(c.claim), e(c.finding), pill(c.status), link(c.url, c.source)]), [27, 41, 15, 17]));
    h3('Competitors and alternatives');
    blk(table(['Name', 'What they offer', 'Price', 'Source'], R.competitors.map((c) => [e(c.name), e(c.offer), e(c.price), link(c.url, c.source)]), [18, 39, 26, 17]));
    if (R.unknowns.length) { h3('Unknowns'); blk(ul(R.unknowns)); }
    h2('Sources');
    const sources = (heading: string, items: string[]) => blk(`<h3>${e(heading)}</h3><div class="srcs">${items.join('')}</div>`);
    sources('Market research', R.sources.map((s) => `<div>${link(s.url, s.title)} <span class="c">${e(site(s.url))}</span></div>`));
    for (const [name, found] of Object.entries(D.cited)) {
      sources(`Cited by ${name}`, Object.entries(found).sort().map(([id, s]) => `<div>${e(id)} · ${link(s.url, s.title)} <span class="c">${e(site(s.url))}</span></div>`));
    }
    for (const u of D.followups ?? []) {
      if (!u.findings?.length && !u.not_found?.length) continue;
      h2(`Follow-up ${u.number} research`);
      blk(`<p class="lines"><strong>You asked:</strong> ${e(u.asked)}</p>`, 'keep');
      if (u.findings?.length) blk(table(['Finding', 'Status', 'Source'], u.findings.map((f) => [e(f.finding), pill(f.status), link(f.url, f.source)]), [65, 15, 20]));
      if (u.not_found?.length) { h3('Could not find out'); blk(ul(u.not_found)); }
    }
    return B.join('');
  }

  const A = [...D.advisors, ...(D.guests ?? [])];
  const guest = (name: string) => (D.guests?.some((g) => g.name === name) ? ' (brought in later)' : '');

  blk(`<h1>${e(D.name)}</h1><div class="m">${e(D.one_liner)}</div><div class="m">${e(D.date)} · ${e(D.mode)}</div>`);
  blk(`<div class="box">${e(DISCLAIMER)}</div>`);
  blk(`<div class="verdict"><div>${pill(D.decision.verdict)} <strong>Panel recommendation</strong></div><p>${e(D.decision.basis)}</p>` +
    (D.decision.dissent ? `<p><strong>Where views differ.</strong> ${e(D.decision.dissent)}</p>` : '') + '</div>');
  h2('Summary');
  for (const p of D.summary) blk(`<p>${cite(p)}</p>`);
  h2('Scorecard');
  const changed = (before: number, after: number) => (before !== after ? ` (was ${before})` : '');
  blk(table(['Score out of 10', ...A.map((a) => a.name + guest(a.name))], [
    ['<strong>Overall</strong>', ...A.map((a) => `<strong>${a.overall.toFixed(1)}</strong>${a.overall !== a.overall_before ? ` (was ${a.overall_before.toFixed(1)})` : ''}`)],
    ['Verdict', ...A.map((a) => pill(a.verdict))],
    ['Confidence', ...A.map((a) => e(a.confidence))],
    ...CATS.map(([k, l]) => [l, ...A.map((a) => `${a.scores[k].score}${changed(a.scores[k].before, a.scores[k].score)} <span class="c">weight ${a.weights[k]}%</span>`)]),
  ], [22, ...A.map(() => 78 / A.length)]));
  if (D.guests?.length) blk('<p class="c">Advisors brought in later are not counted in the panel recommendation.</p>');
  h2('What to do next');
  D.action_plan.forEach((s, i) => blk(`<div class="step"><b>${i + 1}</b><span>${cite(s)}</span></div>`));
  if (D.assumptions?.length) { h3('Assumptions this report rests on'); blk(ul(D.assumptions)); }
  const flagged = [...D.checks.figures, ...D.checks.sources];
  if (flagged.length) { h3('To check: not found in your pitch, the research or a listed source'); blk(ul(flagged)); }
  const x = D.challenge;
  if (x?.case) {
    h2('The case against the consensus');
    blk(`<p class="c">${e(x.advisor)} (simulated), asked to dissent. Own belief in the case: ${e(x.conviction)}.</p><p>${cite(x.case)}</p>`);
    blk(ul(x.points));
    blk(`<p><strong>What would prove it right.</strong> ${cite(x.would_prove_it)}</p>`);
  }

  A.forEach((a, n) => {
    blk(`<h2>${e(a.name)} <span class="c">simulated${guest(a.name)}</span> ${pill(a.verdict)} <span class="ov">${a.overall.toFixed(1)} / 10</span></h2><p>${cite(a.assessment)}</p>`,
      `keep ${n === 0 ? 'brk' : 'rule'}`);
    blk(table(['Area', 'Score', 'Why'], CATS.map(([k, l]) => {
      const s = a.scores[k];
      return [l, String(s.score), cite(s.why) + (s.changed_because ? ` <em>Revised: ${cite(s.changed_because)}</em>` : '')];
    }), [17, 7, 76]));
    blk(`<div class="two"><div><h4>Works in your favour</h4>${ul(a.likes)}<h4>Deal-breakers</h4>${ul(a.deal_breakers)}</div><div><h4>Worries</h4>${ul(a.worries)}</div></div>`);
    blk(`<div class="two"><div><h4>Changes to make</h4>${ul(a.changes)}</div><div><h4>What would change the verdict</h4>${ul(a.would_change_verdict)}</div></div>`);
    blk(`<div class="first"><h4>First step to test</h4><p>${cite(a.first_step)}</p></div>`);
    if (a.track_record?.length) blk(`<h4>Relevant track record</h4><ul>${a.track_record.map((t) => `<li>${e(t.text)} ${link(t.url, t.source)}</li>`).join('')}</ul>`);
  });

  h2("How the advisors see each other's points", true);
  for (const c of D.cross_review) {
    blk(`<h3>${e(c.topic)}</h3><p><strong>${e(c.raised_by)} raised:</strong> ${cite(c.point)}</p>` +
      c.responses.map((r) => `<p class="resp">${pill(r.stance)} <strong>${e(r.advisor)}.</strong> ${cite(r.comment)}</p>`).join('') +
      (c.takeaway ? `<p class="take"><strong>For you:</strong> ${cite(c.takeaway)}</p>` : ''), 'rule');
  }

  if (A.some((a) => a.solutions?.length)) h2('Concerns and suggested fixes', true);
  for (const a of A) {
    if (!a.solutions?.length) continue;
    h3(a.name);
    for (const s of a.solutions) {
      blk(`<div class="sol"><div><strong>${cite(s.concern)}</strong></div><div>${cite(s.solution)}<div class="c">Based on: ${cite(s.based_on)}</div></div></div>`, 'rule');
    }
  }

  if (D.qa?.length) {
    h2('Your answers');
    for (const q of D.qa) blk(`<p><strong>${e(q.asker)}:</strong> ${e(q.question)}<br>${e(q.answer || 'Skipped')}</p>`);
  }
  if (D.followups?.length) h2('Follow-ups');
  for (const u of D.followups ?? []) {
    blk(`<h3>Follow-up ${u.number} · ${e(u.date)}</h3><p class="lines"><strong>You asked:</strong> ${e(u.asked)}</p>`, 'keep rule');
    for (const r of u.responses) {
      r.answer.split(/\n\s*\n/).forEach((part, i) => blk(`<p class="lines">${i ? '' : `<strong>${e(r.advisor)}.</strong> `}${cite(part)}</p>`));
      if (r.verdict_to !== r.verdict_from) blk(`<p>Verdict: ${pill(r.verdict_from)} to ${pill(r.verdict_to)}</p>`);
      for (const v of r.revisions ?? []) blk(`<p class="resp">${e(v.category)} ${v.from} to ${v.to}: ${cite(v.why)}</p>`);
      for (const item of r.solutions ?? []) blk(`<ul><li>${cite(item)}</li></ul>`);
      if (r.still_open?.length) blk(`<p class="c">Still open: ${e(r.still_open.join('; '))}</p>`);
    }
    if (u.takeaways?.length) blk(`<h4>What to do now</h4>${ul(u.takeaways)}`);
  }

  return B.join('');
}

const CSS = `
@page{size:letter;margin:0}
*{box-sizing:border-box}
body{margin:0;-webkit-print-color-adjust:exact;print-color-adjust:exact;font:11.5px/1.45 Inter,system-ui,sans-serif;color:#15181d}
#store{width:712px}
.pg{background:#fff;width:816px;height:1055px;padding:40px 52px 32px;display:flex;flex-direction:column;overflow:hidden;break-after:page}
.pg:last-child{break-after:auto}
.hd,.ft{display:flex;justify-content:space-between;font-size:10px;color:#565d68}
.hd{border-bottom:2px solid #1f7a66;padding-bottom:5px;margin-bottom:12px}
.ft{border-top:1px solid #dde0e5;padding-top:6px;margin-top:8px}
.bd{flex:1;min-height:0;overflow:hidden}
.b{display:flow-root;padding-bottom:7px;overflow-wrap:anywhere}
.rule{border-top:1px solid #e2e5ea;padding-top:7px}
h1{font-size:28px;margin:0;line-height:1.2}h2{font-size:15px;margin:4px 0 0;color:#14594a}h3{font-size:12.5px;margin:2px 0 0}h4{font-size:11px;margin:2px 0;color:#14594a}
p{margin:3px 0}ul{margin:2px 0;padding-left:15px}li{margin:0 0 2px}a{color:#14594a;text-decoration:none}
.m{color:#565d68;font-size:12px}.c{color:#5f6672;font-size:9.5px;font-weight:400}
.box{border:1px solid #c9ced6;border-radius:4px;padding:5px 9px;color:#565d68;font-size:10.5px}
.verdict{background:#f2f4f5;border-radius:6px;padding:10px 12px;font-size:13px}
.pill{display:inline-block;padding:1px 7px;border-radius:9px;font-size:10px;font-weight:600;white-space:nowrap}
.g{background:#e3f2ea;color:#1f6b45}.a{background:#fcf0d4;color:#7a4e00}.r{background:#fbe5d8;color:#9a3b0c}.n{background:#eef0f3;color:#40464f}
.t{width:100%;border-collapse:collapse;table-layout:fixed}
.t th{text-align:left;font-size:10px;color:#565d68;border-bottom:1.5px solid #9aa1ac;padding:3px 6px 3px 0}
.t td{vertical-align:top;border-bottom:1px solid #e2e5ea;padding:3px 6px 3px 0;overflow-wrap:anywhere}
.two{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:18px;align-items:start}
.sol{display:grid;grid-template-columns:200px minmax(0,1fr);gap:14px}
.srcs{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);column-gap:18px;row-gap:2px;font-size:10.5px}
.step{display:flex;gap:8px}.step b{color:#14594a;flex:0 0 16px;white-space:nowrap}
.first,.take{background:#f2f4f5;border-radius:5px;padding:4px 10px}
.ov{font-size:13px;color:#15181d}.lines{white-space:pre-line}.resp{padding-left:10px}
`;

// Runs inside the print page: fills fixed-height pages, splitting two-column lists, tables and source lists.
const PAGINATE = `
async function paginate(){
  await document.fonts.ready;
  const store=document.getElementById('store'), pages=document.getElementById('pages'), meta=store.dataset;
  let body;
  const newPage=()=>{
    const p=document.createElement('div'); p.className='pg';
    for(const c of ['hd','bd','ft']){const d=document.createElement('div'); d.className=c; p.appendChild(d);}
    const [hd,bd,ft]=p.children;
    for(const t of [meta.kind+' · '+meta.name, meta.date]){const s=document.createElement('span'); s.textContent=t; hd.appendChild(s);}
    for(const t of ["AI simulations, not the named people's opinions.", '']){const s=document.createElement('span'); s.textContent=t; ft.appendChild(s);}
    pages.appendChild(p); body=bd;
  };
  const over=()=>body.scrollHeight>body.clientHeight+0.5;
  // Moves trailing list items or rows into a continuation block until the first part fits.
  const split=(b)=>{
    const two=b.querySelector(':scope>.two'), sel=b.querySelector(':scope>table tbody')?'tbody':b.querySelector(':scope>.srcs')?'.srcs':null;
    if(!two&&!sel) return null;
    const rest=b.cloneNode(true);
    if(sel){
      const a=b.querySelector(sel), z=rest.querySelector(sel); z.replaceChildren();
      while(over()&&a.children.length>1) z.prepend(a.lastElementChild);
      if(over()||a.children.length<2){ a.append(...z.children); return null; }
      return rest;
    }
    const cols=[...two.children], rc=[...rest.querySelector('.two').children];
    rc.forEach(c=>c.querySelectorAll('li').forEach(l=>l.remove()));
    while(over()){
      let i=cols[0].offsetHeight>=cols[1].offsetHeight?0:1;
      if(!cols[i].querySelector('li')) i=1-i;
      const items=cols[i].querySelectorAll('li');
      if(!items.length) break;
      const li=items[items.length-1], k=[...cols[i].querySelectorAll('ul')].indexOf(li.parentNode);
      rc[i].querySelectorAll('ul')[k].prepend(li);
    }
    if(!two.querySelector('li')) return null;
    cols.forEach((c,i)=>{
      c.querySelectorAll('ul').forEach(u=>{ if(!u.children.length){u.previousElementSibling.remove();u.remove();} });
      const heads=rc[i].querySelectorAll('h4'), lists=rc[i].querySelectorAll('ul'), kept=[...c.querySelectorAll('h4')].map(h=>h.textContent);
      lists.forEach((u,k)=>{ if(!u.children.length){heads[k].remove();u.remove();} else if(kept.includes(heads[k].textContent)) heads[k].textContent+=' (continued)'; });
    });
    return rest;
  };
  newPage();
  const queue=[...store.children];
  while(queue.length){
    const b=queue.shift();
    if(b.classList.contains('brk')&&body.children.length){
      const used=[...body.children].reduce((s,c)=>s+c.offsetHeight,0);
      if(used>body.clientHeight*0.55) newPage();
    }
    body.appendChild(b);
    if(!over()) continue;
    const original=b.innerHTML, rest=split(b);
    if(rest&&!over()){ newPage(); queue.unshift(rest); continue; }
    b.innerHTML=original;
    b.remove();
    const carry=[];
    while(body.lastElementChild&&body.lastElementChild.classList.contains('keep')){ carry.unshift(body.lastElementChild); body.lastElementChild.remove(); }
    if(!body.children.length){
      body.append(...carry, b);
      // Too tall for any page: move whole elements on to the next one.
      const more=b.cloneNode(false);
      while(over()&&b.children.length>1) more.prepend(b.lastElementChild);
      if(more.children.length){ newPage(); queue.unshift(more); }
      continue;
    }
    newPage(); body.append(...carry); queue.unshift(b);
  }
  const all=pages.querySelectorAll('.pg');
  all.forEach((p,i)=>{ p.querySelector('.ft').lastChild.textContent='Page '+(i+1)+' of '+all.length; });
  store.remove();
}
paginate();
`;

export function printPage(D: Report, kind: Kind = 'report'): string {
  const nonce = randomBytes(16).toString('base64');
  const font = readFileSync(join(APP, 'node_modules', '@fontsource-variable', 'inter', 'files', 'inter-latin-wght-normal.woff2')).toString('base64');
  return `<!doctype html><html lang="en"><head><meta charset="utf-8">` +
    `<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; font-src data:; script-src 'nonce-${nonce}'">` +
    `<title>${e(D.name)} ${kind === 'research' ? 'research' : 'panel report'}</title><style>@font-face{font-family:Inter;font-weight:100 900;src:url(data:font/woff2;base64,${font}) format('woff2')}${CSS}</style></head>` +
    `<body><div id="store" data-kind="${kind === 'research' ? 'Research report' : 'Advisory Panel report'}" data-name="${e(D.name)}" data-date="${e(D.date)}">${blocks(D, kind)}</div><div id="pages"></div><script nonce="${nonce}">${PAGINATE}</script></body></html>`;
}

function findEdge() {
  const found = [process.env.PANEL_EDGE, process.env['ProgramFiles(x86)'], process.env.ProgramFiles]
    .map((p, i) => (p && i ? join(p, 'Microsoft', 'Edge', 'Application', 'msedge.exe') : p))
    .find((p) => p && existsSync(p));
  if (!found) throw new Error('Microsoft Edge was not found, so the PDF cannot be made');
  return found;
}

export async function toPdf(D: Report, kind: Kind = 'report'): Promise<Buffer> {
  const dir = mkdtempSync(join(tmpdir(), 'panel-pdf-'));
  try {
    const page = join(dir, 'report.html'), out = join(dir, 'report.pdf');
    writeFileSync(page, printPage(D, kind));
    await exec(findEdge(), ['--headless=new', '--disable-gpu', '--no-first-run', `--user-data-dir=${join(dir, 'profile')}`,
      '--virtual-time-budget=10000', '--no-pdf-header-footer', `--print-to-pdf=${out}`, pathToFileURL(page).href], { timeout: 90_000, windowsHide: true });
    if (!existsSync(out)) throw new Error('Edge did not produce the PDF');
    return readFileSync(out);
  } finally {
    // Edge can hold its profile for a moment after exiting.
    try { rmSync(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }); } catch { /* left for Windows to clear */ }
  }
}

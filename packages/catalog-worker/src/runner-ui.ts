import { adminHeaders } from "./admin-headers.js";
import type { GitHubProviderActor } from "@zs-home/github-sync";
import type { JobAttemptDetail } from "./runner-evidence.js";
const html = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Runner fleet | Homer</title><link rel="stylesheet" href="/v1/admin/runners/style.css"><script src="/v1/admin/runners/app.js" defer></script></head><body><main><nav><a href="/v1/admin/overview">Homer admin</a> · <a href="/v1/workspace/fleet">Machine fleet</a> · <a href="/v1/admin/machines">Machine fleet setup</a></nav><h1>Runner fleet</h1><p>Configure CI runners on the fleet's machines and request their desired mode. Machines themselves are added and described on the <a href="/v1/admin/machines">Machine fleet setup</a> page.</p><aside><strong>Host execution requires enrollment</strong><p>Desired configuration does not start or stop a runner. Observed status is unknown until fresh evidence is received. Machine-scoped controllers can report observations after enrollment. Native service adapters are not installed by this surface; maintenance must finish current work before stopping.</p></aside><p id="status" role="status" aria-live="polite">Loading configuration…</p><button id="reload" type="button">Read back configuration</button><section aria-labelledby="fleet-title"><h2 id="fleet-title">Runners</h2><div id="fleet"></div></section><section><h2 id="form-title">Add runner</h2><p id="add-hint" hidden>No configured machine is free for a runner. Add the machine on the <a href="/v1/admin/machines">Machine fleet setup</a> page first.</p><form id="machine-form"><fieldset id="fields" disabled><div class="fields"><div class="field"><label for="runner-machine">Machine</label><select id="runner-machine" name="machine"></select></div><div class="field"><label for="runner-runnerId">GitHub runner ID (optional)</label><input id="runner-runnerId" name="runnerId" type="number" min="1" step="1"></div><div class="field"><label for="runner-repository">Repository scope</label><input id="runner-repository" name="repository" required placeholder="Owner/repository" maxlength="140"></div><div class="field"><label for="runner-labels">Labels (comma separated)</label><input id="runner-labels" name="labels" maxlength="1299"></div><div class="field"><label for="runner-desiredState">Desired mode</label><select id="runner-desiredState" name="desiredState"><option value="enabled">Enabled</option><option value="maintenance">Maintenance</option></select></div></div><div class="actions"><button type="submit">Review request</button><button id="new" type="button">New runner</button></div></fieldset></form><p>A machine's alias, kind, operating system and architecture are edited on the <a href="/v1/admin/machines">Machine fleet setup</a> page.</p></section><section id="review" hidden><h2>Review desired configuration</h2><p id="review-text"></p><p>This only records a pending request. Host evidence is shown separately. Maintenance must wait for the current job to finish.</p><button id="save" type="button">Save desired configuration</button><button id="cancel" type="button">Cancel review</button></section><section id="lifecycle-review" aria-labelledby="lifecycle-title" hidden><h2 id="lifecycle-title" tabindex="-1">Review machine operation</h2><p id="lifecycle-review-text"></p><form id="lifecycle-form"><fieldset id="enrollment-fields" hidden><legend>Preprovisioned controller identity</legend><p>Install and qualify the local controller service separately. Provision a dedicated Cloudflare Access identity and keep its secrets outside job accounts. This surface does not install software, issue credentials or start a host.</p><div class="field"><label for="enrollment-digest">Controller principal SHA256</label><input id="enrollment-digest" pattern="[a-f0-9]{64}" maxlength="64" autocomplete="off"></div><div class="field"><label for="enrollment-evidence">Nonsecret enrollment evidence reference</label><input id="enrollment-evidence" maxlength="256" autocomplete="off"></div><p>Never enter tokens, passwords, keys or secret URLs.</p></fieldset><div class="actions"><button id="lifecycle-confirm" type="submit">Confirm machine operation</button><button id="lifecycle-cancel" type="button">Cancel machine operation</button></div></form></section></main></body></html>`;
const css = `:root{font-family:system-ui,sans-serif;color:#172c3a;background:#f3f6f7}body{margin:0}main{max-width:960px;margin:auto;padding:24px}h1{font-size:2.3rem}section,aside{background:white;border:1px solid #ccd7dc;border-radius:12px;padding:20px;margin:20px 0}aside{border-left:5px solid #ac6818}a{color:#075b78}fieldset{border:0;padding:0;margin:0;min-width:0}.fields{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:16px}.field{display:flex;flex-direction:column;gap:6px}label{font-weight:600}input,select,button{font:inherit;border:1px solid #8b9fa9;border-radius:6px;padding:10px;box-sizing:border-box;min-width:0}button{cursor:pointer;background:#075b78;color:white}button:disabled{opacity:.5;cursor:default}.actions{display:flex;gap:12px;flex-wrap:wrap;margin-top:20px}.machine{border-bottom:1px solid #ccd7dc;padding:14px 0;overflow-wrap:anywhere}.machine p{margin:8px 0}#status{overflow-wrap:anywhere}#lifecycle-review-text{white-space:pre-wrap;overflow-wrap:anywhere}.lifecycle-status{white-space:pre-wrap}#review-text{white-space:pre-wrap;overflow-wrap:anywhere}:focus-visible{outline:3px solid #c47008;outline-offset:3px}@media(max-width:600px){main{padding:14px}.fields{grid-template-columns:1fr}section,aside{padding:16px}h1{font-size:1.8rem}}.job-attempt{overflow-wrap:anywhere}.job-attempt dt{font-weight:600}.job-attempt dd{margin:0 0 10px}`;
const js = `
const $=id=>document.getElementById(id),form=$('machine-form'),fields=$('fields');
let current=null,pending=null,uncertain=null,busy=false;
let lifecycleReview=null,lifecycleUncertain=false;
const cards=new Map();
const field=name=>form.elements.namedItem(name);
function status(text){$('status').textContent=text;}
function controls(){fields.disabled=busy||!!uncertain||!current;$('reload').disabled=busy;$('save').disabled=busy||!!uncertain||lifecycleUncertain;fields.disabled=fields.disabled||lifecycleUncertain;for(const card of cards.values())updateLifecycleControls(card);$('lifecycle-confirm').disabled=busy||!!uncertain||lifecycleUncertain||!lifecycleReview||!allowed(lifecycleReview.card,lifecycleReview.action);}
let editing=null;
function isRunner(m){return Object.hasOwn(m,'desiredState');}
function machineOptions(machines){const select=field('machine');select.replaceChildren();for(const m of machines){const option=document.createElement('option');option.value=m.id;option.textContent=m.alias+' ('+m.id+')';select.append(option);}}
function reset(){form.reset();editing=null;const free=current?current.machines.filter(m=>!isRunner(m)):[];machineOptions(free);field('machine').disabled=false;$('add-hint').hidden=!current||free.length>0;$('form-title').textContent='Add runner';pending=null;$('review').hidden=true;}
function editRunner(m){editing=m.id;machineOptions([m]);field('machine').disabled=true;$('add-hint').hidden=true;field('repository').value=m.repository;field('desiredState').value=m.desiredState;field('runnerId').value=m.runnerId??'';field('labels').value=m.labels.join(', ');$('form-title').textContent='Edit runner: '+m.alias;pending=null;$('review').hidden=true;}
function render(){closeLifecycleReview();cards.clear();const fleet=$('fleet');fleet.replaceChildren();const runners=current.machines.filter(isRunner);if(!runners.length){fleet.textContent='No runners configured.';return;}
for(const m of runners){const article=document.createElement('article');article.className='machine';article.dataset.machineId=m.id;const title=document.createElement('h3');title.textContent=m.alias;const detail=document.createElement('p');detail.textContent=m.id+' · '+m.kind+' / '+m.os+' / '+m.architecture+' · '+m.repository;const state=document.createElement('p');state.textContent='Desired: '+m.desiredState+' · Configuration intent only; see host-reported evidence below.';const edit=document.createElement('button');edit.type='button';edit.textContent='Edit '+m.alias;edit.addEventListener('click',()=>{if(busy||uncertain||lifecycleUncertain)return;closeLifecycleReview();editRunner(m);field('repository').focus();});article.append(title,detail,state,edit);fleet.append(article);createLifecycle(article,m);}}
async function read(){invalidateLifecycle();const response=await fetch('/v1/admin/runners/config',{cache:'no-store',redirect:'error'});if(!response.ok)throw new Error('Read failed ('+response.status+')');const body=await response.json();if(!body.config||!Number.isSafeInteger(body.config.revision)||body.config.revision<0||!Array.isArray(body.config.machines))throw new Error('Invalid readback');current=body.config;render();const results=await Promise.all([...cards.values()].map(card=>card.reading));if(!results.every(Boolean))throw new Error('Lifecycle unavailable');lifecycleUncertain=false;controls();return current;}
async function reconcile(){const attempted=uncertain,editingId=editing;await read();uncertain=null;reset();const fresh=current.machines.find(m=>m.id===editingId&&isRunner(m));if(fresh)editRunner(fresh);if(attempted){status(JSON.stringify(current)===JSON.stringify(attempted)?'Readback confirmed the desired configuration was saved. Host execution requires separate evidence.':'Readback differs from the attempted request. Unsaved draft discarded; the form now shows current configuration. Review and reapply any intended changes. No request was retried.');}else status('Loaded revision '+current.revision+'. Unsaved draft discarded; current configuration loaded. Host evidence is shown separately.');}
$('reload').addEventListener('click',async()=>{busy=true;controls();try{await reconcile();}catch{invalidateLifecycle();status('Readback unavailable. Mutations remain disabled until configuration and lifecycle can be read.');}finally{busy=false;controls();}});
$('new').addEventListener('click',reset);
$('cancel').addEventListener('click',()=>{pending=null;$('review').hidden=true;});
form.addEventListener('input',()=>{pending=null;$('review').hidden=true;});
form.addEventListener('submit',event=>{event.preventDefault();if(!current||busy||uncertain||lifecycleUncertain)return;closeLifecycleReview();const id=field('machine').value;const machines=current.machines.slice();const at=machines.findIndex(x=>x.id===id);if(at<0){status('Choose a configured machine. Add new machines on the Machine fleet setup page.');return;}const base=machines[at];if(isRunner(base)&&editing!==id){status('That machine already has a runner. Use its Edit button.');return;}const m={id:base.id,alias:base.alias,kind:base.kind,os:base.os,architecture:base.architecture,repository:field('repository').value.trim(),desiredState:field('desiredState').value,runnerId:field('runnerId').value?Number(field('runnerId').value):null,labels:field('labels').value.split(',').map(x=>x.trim()).filter(Boolean)};machines[at]=m;pending={version:2,revision:current.revision+1,machines};$('review-text').textContent='Revision '+current.revision+' → '+pending.revision+'\\n'+m.alias+' ('+m.id+'): '+m.kind+' / '+m.os+' / '+m.architecture+'\\nRepository: '+m.repository+'\\nRunner ID: '+(m.runnerId??'not registered')+'\\nLabels: '+m.labels.join(', ')+'\\nDesired mode: '+m.desiredState;$('review').hidden=false;$('save').focus();});
$('save').addEventListener('click',async()=>{if(!pending||busy||uncertain||lifecycleUncertain)return;const attempted=pending;busy=true;uncertain=attempted;controls();try{const response=await fetch('/v1/admin/runners/config',{method:'PUT',headers:{'Content-Type':'application/json','If-Match':'"'+current.revision+'"'},body:JSON.stringify(attempted)});if(!response.ok)throw new Error('Save not confirmed');await reconcile();reset();}catch{status('Save result uncertain. Reading back before any manual retry.');try{await reconcile();}catch{invalidateLifecycle();status('Save result unknown and readback unavailable. Read back configuration before retrying.');}}finally{busy=false;controls();}});
const actionLabels={enroll:'Enroll/Reconnect',resume:'Resume',drain:'Drain',disconnect:'Disconnect',finish:'Finish disconnect',revoke:'Revoke access now'};
const consequences={enroll:'Review an already provisioned controller identity. Enrollment authorizes reports and polling; installation and native adapter qualification remain separate.',resume:'Request enabled runner mode. Host evidence must confirm execution.',drain:'Request maintenance. Finish active work before stopping; retain controller enrollment.',disconnect:'Request maintenance and disconnect pending. Retain enrollment until fresh host evidence confirms stopped, idle and admission closed, then review Finish disconnect.',finish:'Revoke Homer enrollment after the server rechecks fresh stopped, idle and admission-closed evidence. Local re-enrollment is required to return.',revoke:'Immediately revoke Homer access. GitHub jobs and the listener may still run. Runner stop is unconfirmed; local re-enrollment is required to return.'};
function invalidateLifecycle(){lifecycleUncertain=true;pending=null;$('review').hidden=true;closeLifecycleReview();for(const card of cards.values()){card.invalid=true;card.snapshot=null;paintLifecycle(card);}}
function closeLifecycleReview(){lifecycleReview=null;$('lifecycle-review').hidden=true;$('lifecycle-form').reset();}
function canFinish(s){const o=s?.observation,r=o?.latest?.report;return s?.disconnectPending&&s.connectionState==='connected'&&o?.freshness==='fresh'&&o.operationState==='complete'&&r?.revision===s.configRevision&&o.latest.bindingRevision===s.bindingRevision&&r.listener==='stopped'&&r.job==='idle'&&r.acceptingJobs===false;}
function allowed(card,action){const s=card.snapshot;if(!card.article.isConnected||card.invalid||!s||card.loading||s.configRevision!==card.configRevision)return false;if(action==='enroll')return !s.binding?.enabled;if(!s.binding?.enabled)return false;if(action==='finish')return canFinish(s);if(action==='disconnect')return !s.disconnectPending;return true;}
function updateLifecycleControls(card){for(const [action,button] of Object.entries(card.buttons))button.disabled=busy||!!uncertain||lifecycleUncertain||!allowed(card,action);}
function paintLifecycle(card){const s=card.snapshot;const o=s?.observation;card.observation.textContent=o?'Host-reported evidence: '+o.freshness+' · Operation: '+o.operationState+(o.latest?' · Observed at: '+o.latest.report.observedAt+' · Received at: '+o.latest.receipt.receivedAt:' · No report received.'):'Host-reported evidence unavailable. Observed status remains unknown.';if(!s){card.view.textContent='Connection: unknown · Lifecycle readback unavailable. Mutations disabled until successful readback.';updateLifecycleControls(card);return;}const r=o.latest?.report,last=s.history.at(-1);card.view.textContent='Connection: '+s.connectionState+(s.connectionState==='revoked'?' · Access revoked; runner stop unconfirmed.':'')+'\\nRunner desired mode: '+s.desiredState+' · Host-reported operation: '+o.operationState+' · Evidence: '+o.freshness+'\\nLatest host report: listener '+(r?.listener??'unknown')+' · job '+(r?.job??'unknown')+' · admission '+(r?.acceptingJobs===true?'open':r?.acceptingJobs===false?'closed':'unknown')+(r?'\\nObserved at: '+r.observedAt+' · Received at: '+o.latest.receipt.receivedAt:'\\nNo report received.')+'\\nDisconnect pending: '+(s.disconnectPending?'yes':'no')+(last?'\\nLast operation: '+last.action+' · '+last.outcome+' · '+last.requestedAt+'\\nOperator: Unattributed · '+last.operatorDigest:'\\nLast operation: none')+(s.binding?'\\nEnrollment operator: Unattributed · '+s.binding.operatorDigest+' · '+s.binding.requestedAt:'');updateLifecycleControls(card);}
function createLifecycle(article,m){const observation=document.createElement('p');observation.className='host-observation';observation.textContent='Host-reported evidence: loading…';article.append(observation);const view=document.createElement('p');view.className='lifecycle-status';view.setAttribute('aria-live','polite');view.textContent='Connection: unknown · Loading lifecycle…';const actions=document.createElement('div');actions.className='actions';const card={article,m,configRevision:current.revision,observation,view,buttons:{},snapshot:null,loading:true};cards.set(m.id,card);for(const [action,label] of Object.entries(actionLabels)){const button=document.createElement('button');button.type='button';button.textContent=label;button.disabled=true;button.addEventListener('click',()=>reviewLifecycle(card,action,button));card.buttons[action]=button;actions.append(button);}article.append(view,actions);card.reading=loadLifecycle(card);}
async function getJSON(path){const response=await fetch(path,{cache:'no-store',redirect:'error'});if(!response.ok)throw new Error('Readback unavailable');return response.json();}
function lifecyclePath(id){return '/v1/admin/runners/lifecycle?machineId='+encodeURIComponent(id);}
function bindingPath(id){return '/v1/admin/runners/binding?machineId='+encodeURIComponent(id);}
async function loadLifecycle(card){card.loading=true;updateLifecycleControls(card);const started=performance.now();try{const s=await getJSON(lifecyclePath(card.m.id));if(!card.article.isConnected||card.invalid)return false;const o=s.observation;if(s.machineId!==card.m.id||s.configRevision!==card.configRevision||s.desiredState!==card.m.desiredState||o?.machineId!==card.m.id||!['unenrolled','revoked','connected','stale','unknown'].includes(s.connectionState)||![s.configRevision,s.bindingRevision,s.operationRevision].every(n=>Number.isSafeInteger(n)&&n>=0)||!Array.isArray(s.history)||!o||o.source!=='host-reported'||!['fresh','stale','unknown'].includes(o.freshness)||!['complete','pending','blocked','unknown'].includes(o.operationState)||!Number.isFinite(o.validForMs)||o.validForMs<0||o.validForMs>86400000)throw new Error('Invalid readback');card.snapshot=s;card.loading=false;const remaining=o.validForMs-(performance.now()-started);const expire=()=>{if(!card.article.isConnected||card.snapshot!==s)return;if(s.connectionState==='connected')s.connectionState='stale';o.freshness='stale';o.operationState='unknown';paintLifecycle(card);controls();};if(o.freshness==='fresh'){if(remaining<=0)expire();else setTimeout(expire,remaining);}paintLifecycle(card);controls();return true;}catch{if(card.article.isConnected&&!card.invalid){invalidateLifecycle();controls();}return false;}}
async function reviewLifecycle(card,action,button){if(busy||uncertain||lifecycleUncertain||!allowed(card,action))return;closeLifecycleReview();pending=null;$('review').hidden=true;const bindingRevision=card.snapshot.bindingRevision;if(action==='enroll'){card.loading=true;updateLifecycleControls(card);try{const b=await getJSON(bindingPath(card.m.id));if(!card.article.isConnected||card.invalid)return;if(b.machineId!==card.m.id||b.revision!==bindingRevision)throw new Error('Changed binding');}catch{if(!card.article.isConnected||card.invalid)return;invalidateLifecycle();controls();status('Enrollment readback unavailable or changed. Read back configuration before reviewing again.');return;}card.loading=false;}if(!card.article.isConnected||busy||uncertain||lifecycleUncertain||!allowed(card,action))return;lifecycleReview={card,action,button,bindingRevision,snapshot:{...card.snapshot}};$('enrollment-fields').hidden=action!=='enroll';$('enrollment-digest').required=action==='enroll';$('enrollment-evidence').required=action==='enroll';$('lifecycle-review-text').textContent=card.m.alias+' ('+card.m.id+')\\nRepository: '+card.m.repository+'\\nAction: '+actionLabels[action]+'\\n'+consequences[action];$('lifecycle-review').hidden=false;controls();$('lifecycle-title').focus();}
$('lifecycle-cancel').addEventListener('click',()=>{const button=lifecycleReview?.button;closeLifecycleReview();button?.focus();});
$('lifecycle-form').addEventListener('submit',async event=>{event.preventDefault();const review=lifecycleReview;if(!review||busy||uncertain||lifecycleUncertain||!allowed(review.card,review.action))return;const {card,action,snapshot}=review;let path=lifecyclePath(card.m.id),method='POST',headers={'Content-Type':'application/json'},body={action:action==='finish'?'disconnect':action,configRevision:snapshot.configRevision,bindingRevision:snapshot.bindingRevision,operationRevision:snapshot.operationRevision};if(action==='enroll'){const principalDigest=$('enrollment-digest').value.trim(),evidenceRef=$('enrollment-evidence').value.trim();if(!/^[a-f0-9]{64}$/.test(principalDigest)||!/^[A-Za-z0-9][A-Za-z0-9:/.#_-]{0,255}$/.test(evidenceRef)){status('Enter only a lowercase SHA256 digest and a nonsecret evidence reference without spaces or query parameters.');return;}path=bindingPath(card.m.id);method='PUT';headers['If-Match']='"'+review.bindingRevision+'"';body={revision:review.bindingRevision+1,principalDigest,evidenceRef,enabled:true};}busy=true;lifecycleUncertain=true;controls();closeLifecycleReview();let confirmed=false;try{const response=await fetch(path,{method,headers,body:JSON.stringify(body),redirect:'error'});confirmed=response.ok;}catch{}status('Reading back machine operation. No request will be replayed.');try{await reconcile();const fresh=cards.get(card.m.id);if(!fresh||!await fresh.reading)throw new Error('Unavailable');if(action==='enroll'){const b=await getJSON(bindingPath(card.m.id));if(b.revision!==fresh.snapshot.bindingRevision)throw new Error('Changed binding');}lifecycleUncertain=false;status((confirmed?'Machine operation recorded.':'Request result uncertain or conflicted; current state read back. Stale review discarded.')+' Review current state before a manual retry. No request was retried. Host execution requires fresh evidence.');}catch{invalidateLifecycle();status('Machine operation result unknown and readback unavailable. Mutations disabled. Read back configuration before retrying.');}finally{busy=false;controls();}});

(async()=>{busy=true;controls();try{await reconcile();}catch{invalidateLifecycle();status('Configuration unavailable. Use Read back configuration to try again.');}finally{busy=false;controls();}})();
`;
export function runnerAsset(path: string): Response {
  if (path.endsWith("/app.js"))
    return new Response(js, { headers: adminHeaders("text/javascript") });
  if (path.endsWith("/style.css")) return new Response(css, { headers: adminHeaders("text/css") });
  return new Response(html, { headers: adminHeaders() });
}

const escape = (value: string) =>
  value.replace(
    /[&<>"']/g,
    (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!,
  );

function evidenceField(label: string, value: string | number | null | undefined): string {
  return `<dt>${label}</dt><dd>${escape(String(value ?? "Unknown"))}</dd>`;
}

function sourceActor(actor: GitHubProviderActor | null | undefined): string | null {
  return actor ? `${actor.login} (${actor.id})` : null;
}

export function jobAttemptPage(detail: JobAttemptDetail): Response {
  const { identity, observation, receipts, conflicts, historyTruncated, currentRunner } = detail;
  const host = currentRunner?.host;
  const operator = currentRunner?.operator;
  const phases = { queued: "Queued", in_progress: "In progress", completed: "Completed" };
  const attempt = observation?.runAttempt;
  const receiptList = receipts
    .map(
      (receipt) =>
        `<li><code>${escape(receipt.evidenceKey)}</code><dl>
      ${evidenceField("Delivery ID", receipt.deliveryId)}
      ${evidenceField("Sequence", receipt.sequence)}
      ${evidenceField("Received at", receipt.receivedAt)}
      ${evidenceField("Payload SHA-256", receipt.payloadSha256)}
    </dl></li>`,
    )
    .join("");
  const source = observation
    ? `<p><a href="${escape(observation.evidenceUrl)}" rel="noreferrer">Open GitHub job evidence</a></p>`
    : "";
  const notices = conflicts.map((conflict) => `<li><code>${escape(conflict)}</code></li>`).join("");
  return new Response(
    `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Job Attempt evidence | Homer</title><link rel="stylesheet" href="/v1/admin/runners/style.css"></head><body><main class="job-attempt">
    <nav><a href="/v1/admin/runners">Runner fleet</a></nav>
    <h1>Job Attempt evidence</h1>
    <section aria-labelledby="job-work"><h2 id="job-work">Work</h2><dl>
      ${evidenceField("Repository", observation?.repository)}
      ${evidenceField("Repository ID", identity.repositoryId)}
      ${evidenceField("Workflow run ID", identity.workflowRunId)}
      ${evidenceField("Workflow ID", observation?.workflowId)}
      ${evidenceField("Job ID", identity.jobId)}
      ${evidenceField("Job", observation?.jobName)}
      ${evidenceField("Run attempt", attempt ? `Reported attempt ${attempt} (unconfirmed)` : null)}
      ${evidenceField("GitHub job state", observation && phases[observation.status])}
      ${evidenceField("Conclusion", observation?.conclusion)}
      ${evidenceField("Commit SHA", observation?.headSha)}
      ${evidenceField("Branch", null)}
      ${evidenceField("Pull requests", null)}
      ${evidenceField("GitHub Runner ID", observation?.runnerId)}
      ${evidenceField("Original GitHub actor", sourceActor(observation?.originalActor))}
      ${evidenceField("Triggering GitHub actor", sourceActor(observation?.triggeringActor))}
      ${evidenceField("Homer Attribution", "Unattributed")}
      ${evidenceField("Created at", observation?.createdAt)}
      ${evidenceField("Started at", observation?.startedAt)}
      ${evidenceField("Completed at", observation?.completedAt)}
      ${evidenceField("GitHub observation collected at", observation?.provenance.collectedAt)}
      ${evidenceField("GitHub Source Freshness", null)}
    </dl>${source}${notices ? `<ul>${notices}</ul>` : ""}</section>
    <section aria-labelledby="job-operations"><h2 id="job-operations">Operations</h2>
      <dl>
        ${evidenceField("Current Runner configuration", currentRunner && `${currentRunner.alias} (${currentRunner.machineId})`)}
        ${evidenceField("Runner configuration revision", currentRunner?.configRevision)}
        ${evidenceField("Machine that ran the job", null)}
        ${evidenceField("Desired mode", currentRunner?.desiredState)}
      </dl>
      <h3>Host report</h3><dl>
        ${evidenceField("Host report freshness", host ? currentRunner?.hostFreshness : null)}
        ${evidenceField("Host-reported listener", host?.report.listener)}
        ${evidenceField("Host-reported job", host?.report.job)}
        ${evidenceField("Host accepts jobs", host?.report.acceptingJobs == null ? null : host.report.acceptingJobs ? "Yes" : "No")}
        ${evidenceField("Controller principal digest", host?.principalDigest)}
        ${evidenceField("Host operation ID", host?.report.operationId)}
        ${evidenceField("Host report observed at", host?.report.observedAt)}
        ${evidenceField("Host report ID", host?.receipt.reportId)}
        ${evidenceField("Host receipt received at", host?.receipt.receivedAt)}
      </dl>
      <h3>Latest lifecycle request</h3><dl>
        ${evidenceField("Operator request", operator?.action)}
        ${evidenceField("Operator requester digest", operator?.operatorDigest)}
        ${evidenceField("Requested at", operator?.requestedAt)}
      </dl>
    </section>
    <section aria-labelledby="job-receipts"><h2 id="job-receipts">Delivery receipts</h2>
      ${historyTruncated ? "<p>Showing the first 200 receipts. Job state is Unknown.</p>" : ""}
      ${receiptList ? `<ol>${receiptList}</ol>` : "<p>No delivery receipts.</p>"}
    </section></main></body></html>`,
    { headers: adminHeaders() },
  );
}

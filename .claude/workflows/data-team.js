export const meta = {
  name: 'data-team',
  description: 'One stage of a data-team batch: the researchers, or the reviewer then the writers and editors, or the live editor',
  whenToUse: 'Run by the data manager with the run file that `npm run data-team -- brief <batch> <stage>` writes. The data is already inside that file: never type a batch into args by hand.',
  phases: [{ title: 'Research' }, { title: 'Review' }, { title: 'Write' }, { title: 'Edit' }, { title: 'Proofread' }],
}

// THE DATA TEAM'S AGENT STAGES (docs/codebase/data-team.md).
//
// `brief` copies this file with the next line replaced by the batch's data, so the manager passes nothing and
// types no fact. Every agent runs as its own ROLE (.claude/agents/data-*.md): the role, not this script, decides
// which tools it holds. No role that reads the open web can run a command or touch a file.
//
// The answers are read back out of this run's journal by `npm run data-team -- take`, which finds them by their
// tag. What this script returns is only a count, so a batch's facts never pass through the manager's context.
const RUN = args // RUN

const S = (props, required) => ({ type: 'object', properties: props, required })
const STR = { type: 'string' }
const LIST = (items) => ({ type: 'array', items })
const FACTS = S({
  tag: STR,
  facts: LIST(S({ target: STR, field: STR, value: {}, evidence: LIST(S({ url: STR, quote: STR, fact: STR, as_value: {} }, ['url', 'quote'])), tried: LIST(STR) }, ['target', 'field', 'value', 'evidence'])),
  dry: LIST(S({ target: STR, field: STR, tried: LIST(STR) }, ['target', 'field'])),
}, ['tag', 'facts', 'dry'])
const VERDICTS = S({ tag: STR, verdicts: LIST(S({ id: STR, decision: { type: 'string', enum: ['confirm', 'downgrade', 'reject'] }, page_shows: { type: 'boolean' }, reason: STR }, ['id', 'decision', 'page_shows', 'reason'])) }, ['tag', 'verdicts'])
const TEXTS = S({ tag: STR, texts: LIST(S({ target: STR, field: STR, value: {}, facts_used: LIST(STR) }, ['target', 'field', 'value', 'facts_used'])) }, ['tag', 'texts'])
const ONE = (...v) => ({ type: 'string', enum: v })
const JUDGED = S({ tag: STR, judgements: LIST(S({ target: STR, field: STR, wording: ONE('ours', 'close'), factual: ONE('yes', 'no'), reads: ONE('well', 'poor'), reason: STR }, ['target', 'field', 'wording', 'factual', 'reads', 'reason'])) }, ['tag', 'judgements'])

const READ = S({ tag: STR, judgements: LIST(S({ target: STR, field: STR, reads: ONE('well', 'poor'), agrees: ONE('yes', 'no'), own: ONE('yes', 'lifted'), reason: STR }, ['target', 'field', 'reads', 'agrees', 'own', 'reason'])) }, ['tag', 'judgements'])
const COMPARED = S({ tag: STR, comparisons: LIST(S({ target: STR, field: STR, same_facts: ONE('yes', 'no'), reads: ONE('well', 'poor'), reason: STR }, ['target', 'field', 'same_facts', 'reads', 'reason'])) }, ['tag', 'comparisons'])

// A session reads role files from the folder it STARTED in. One that entered a worktree afterwards (the build
// session) cannot see that worktree's roles, so `brief --inline-roles` carries each role's instructions, model
// and effort in the prompt.
// The tool limits are NOT in force that way: it is for a test run, never for routine batches.
const as = (role, prompt, opts) => (RUN.inline && RUN.inline[role]
  ? agent(RUN.inline[role].limit + '\n\n' + RUN.inline[role].text + '\n\n---\n\n' + prompt, { ...opts, model: RUN.inline[role].model, effort: RUN.inline[role].effort })
  : agent(prompt, { ...opts, agentType: role }))

const out = { batch: RUN.batch, stage: RUN.stage, researchers: 0, facts: 0, dry: 0, verdicts: 0, texts: 0, judged: 0, failed: [] }

if ((RUN.research || []).length) {
  phase('Research')
  const res = await parallel(RUN.research.map((c) => () => as(c.role, c.prompt, { label: 'research ' + c.key, phase: 'Research', schema: FACTS })))
  res.forEach((r, i) => {
    if (!r) { out.failed.push(RUN.research[i].key); return }
    out.researchers++; out.facts += (r.facts || []).length; out.dry += (r.dry || []).length
  })
}

const verdict = new Map()
if ((RUN.review || []).length) {
  phase('Review')
  const res = await parallel(RUN.review.map((c) => () => as('data-reviewer', c.prompt, { label: c.key, phase: 'Review', schema: VERDICTS })))
  res.forEach((r, i) => {
    if (!r) { out.failed.push(RUN.review[i].key); return }
    for (const v of r.verdicts || []) { verdict.set(v.id, v); out.verdicts++ }
  })
}

// Which facts a writer is handed. This mirrors applyVerdicts() in scripts/data-team/evidence.mjs, and that script
// stays the authority: a text built on a fact it does not confirm fails the copy check and is never published.
const usable = (f) => {
  if (f.final != null) return f.final   // a second writing: the script has already applied the verdicts
  const v = verdict.get(f.id) || (f.rep && verdict.get(f.rep))   // one verdict covers every climb's copy of a crag-wide fact
  if (v && v.decision !== 'confirm') return false   // nothing a reviewer doubted is written
  if (f.pre === 'usable') return true
  return !!v && (f.found || !!v.page_shows)
}

if ((RUN.write || []).length) {
  await pipeline(
    RUN.write,
    async (c) => {
      const facts = c.facts.filter(usable)
      const wanted = c.texts.filter((t) => facts.some((f) => f.target === t.target && f.field.split('.')[0] === t.field))
      if (!wanted.length) return null
      const given = facts.map((f) => ({ id: f.id, target: f.target, field: f.field, value: f.value }))
      const r = await as('data-writer', c.head + '\n\nWrite only these (target / field):\n' + wanted.map((t) => '  ' + t.target + ' / ' + t.field).join('\n') + '\n\nFacts (the only things you know):\n' + JSON.stringify(given, null, 1),
        { label: c.key, phase: 'Write', schema: TEXTS })
      if (!r) { out.failed.push(c.key); return null }
      out.texts += (r.texts || []).length
      return r.texts || []
    },
    async (texts, c) => {
      if (!texts || !texts.length) return null
      const used = new Set()
      const rows = texts.map((t) => {
        const ps = [...new Set((t.facts_used || []).flatMap((id) => (c.facts.find((f) => f.id === id) || { passages: [] }).passages))]
        ps.forEach((p) => used.add(p))
        const facts = (t.facts_used || []).map((id) => c.facts.find((f) => f.id === id)).filter(Boolean).map((f) => ({ field: f.field, value: f.value }))
        return { target: t.target, field: t.field, text: t.value, facts, passages: ps }
      })
      const passages = [...used].sort((a, b) => a - b).map((p) => 'P' + p + ': ' + c.passages[p - 1]).join('\n\n')
      const r = await as('data-editor', c.judgeHead + '\n\nSource passages:\n\n' + (passages || '(none were saved)') + '\n\nTexts (each with the facts it was written from and the passages those came from):\n' + JSON.stringify(rows, null, 1),
        { label: c.key.replace('write', 'edit'), phase: 'Edit', schema: JUDGED })
      if (!r) { out.failed.push(c.key + ' (editor)'); return null }
      out.judged += (r.judgements || []).length
      return true
    },
  )
}

// The live editor's line (scripts/data-team/proofread.mjs): text already on a page is read, and what reads badly is
// reworded from itself and compared with what it would replace.
if ((RUN.proof || []).length) {
  phase('Proofread')
  const res = await parallel(RUN.proof.map((c) => () => as('data-live-editor', c.prompt, { label: c.key, phase: 'Proofread', schema: READ })))
  res.forEach((r, i) => { if (!r) out.failed.push(RUN.proof[i].key); else out.judged += (r.judgements || []).length })
}
if ((RUN.polish || []).length) {
  await pipeline(
    RUN.polish,
    async (c) => {
      const r = await as('data-writer', c.head, { label: c.key, phase: 'Write', schema: TEXTS })
      if (!r) { out.failed.push(c.key); return null }
      out.texts += (r.texts || []).length
      return r.texts || []
    },
    async (texts, c) => {
      const pairs = c.before.map((x) => ({ ...x, after: ((texts || []).find((t) => t.target === x.target && t.field === x.field) || {}).value })).filter((x) => x.after != null)
      if (!pairs.length) return null
      const r = await as('data-live-editor', c.compareHead + '\n\nEntries:\n' + JSON.stringify(pairs, null, 1), { label: c.key.replace('polish', 'compare'), phase: 'Proofread', schema: COMPARED })
      if (!r) { out.failed.push(c.key + ' (compare)'); return null }
      out.judged += (r.comparisons || []).length
      return true
    },
  )
}

if (out.failed.length) log('no answer from: ' + out.failed.join(', ') + ' (their climbs stay open for a later batch)')
return out

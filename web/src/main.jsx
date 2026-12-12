import React, { useEffect, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import './style.css';

const sections = [
  {key: 'education', label: 'Education', add: 'Add education', fields: [
    ['title', 'Institution'], ['date', 'Dates'], ['description', 'Degree, grades, or other details', true],
  ]},
  {key: 'experience', label: 'Professional experience', add: 'Add experience', fields: [
    ['title', 'Role'], ['organization', 'Company'], ['date', 'Dates'],
    ['description', 'Achievements and responsibilities (one bullet per line)', true],
  ]},
  {key: 'projects', label: 'Projects', add: 'Add project', fields: [
    ['title', 'Project title'], ['organization', 'Technologies'],
    ['description', 'Project description and results (one bullet per line)', true],
  ]},
  {key: 'skills', label: 'Technical skills', add: 'Add skill group', fields: [
    ['title', 'Category (e.g. Programming)'], ['description', 'Skills (e.g. Python, SQL)'],
  ]},
  {key: 'activities', label: 'Campus activities and training', add: 'Add activity or training', fields: [
    ['title', 'Organization, activity, or course'], ['organization', 'Role or status'],
    ['description', 'Contributions (one bullet per line)', true],
  ]},
  {key: 'languages', label: 'Languages', add: 'Add language', fields: [
    ['title', 'Language'], ['organization', 'Proficiency'],
  ]},
];
let nextEntryId = 0;
const entry = (value = {}) => ({id: ++nextEntryId, title: '', organization: '', date: '', description: '', ...value});
const linesOf = value => (value ?? '').split('\n').map(line => line.trim()).filter(Boolean);
const join = (left, right, separator) => [left, right].filter(Boolean).join(separator);

function readEntries(key, text) {
  if (key === 'languages') {
    return (text ?? '').split(/,(?![^()]*\))/).map(line => line.trim()).filter(Boolean).map(line => {
      const match = line.match(/^(.*?)\s*\(([^()]*)\)$/);
      return entry(match ? {title: match[1], organization: match[2]} : {title: line});
    });
  }
  const entries = [];
  let current = null;
  for (const line of linesOf(text)) {
    if (line.startsWith('# ') && key !== 'skills') {
      const [heading, date = ''] = line.slice(2).split(' || ');
      const separator = key === 'experience' ? ', ' : /\s+\|\s+/;
      const supportsOrganization = ['experience', 'projects', 'activities'].includes(key);
      const [title, ...organization] = supportsOrganization ? heading.split(separator) : [heading];
      current = entry({title, organization: organization.join(key === 'experience' ? ', ' : ' | '), date});
      entries.push(current);
    } else if (line.includes(' :: ') && ['education', 'skills'].includes(key)) {
      const position = line.indexOf(' :: ');
      entries.push(entry({title: line.slice(0, position), description: line.slice(position + 4), inline: true}));
      current = null;
    } else if (current && (key === 'education' || line.startsWith('- ') || line.startsWith('• '))) {
      current.description = join(current.description, line.replace(/^[-•] /, ''), '\n');
    } else if (key === 'skills') {
      entries.push(entry({description: line}));
    } else if (key === 'activities' && !/^[-•] /.test(line)) {
      const [title, ...organization] = line.split(/\s+\|\s+/);
      entries.push(entry({title, organization: organization.join(' | '), plain: true}));
      current = null;
    } else {
      entries.push(entry({description: line.replace(/^[-•] /, '')}));
    }
  }
  return entries;
}

function writeEntries(key, entries) {
  const blocks = entries.map(item => {
    const title = item.title.trim();
    const organization = item.organization.trim();
    const date = item.date.trim();
    const details = linesOf(item.description);
    const description = details.join(' ');
    if (key === 'languages') return title && (organization ? `${title} (${organization})` : title);
    if (key === 'skills') return join(title, description, ' :: ');
    if (key === 'education' && item.inline && !date) return join(title, description, ' :: ');
    if (key === 'education') return join(title && '# ' + join(title, date, ' || '), details.join('\n'), '\n');
    const heading = join(title, organization, key === 'experience' ? ', ' : '  |  ');
    if (key === 'activities' && item.plain && !details.length) return heading;
    const firstLine = heading && '# ' + join(heading, date, ' || ');
    return [firstLine, ...details.map(line => '- ' + line)].filter(Boolean).join('\n');
  }).filter(Boolean);
  return blocks.join(key === 'languages' ? ', ' : '\n');
}

const emptyJob = {url: '', title: '', company: '', location: '', description: ''};
const statuses = ['Applied', 'Assessment', 'Interview', 'Offer', 'Rejected', 'Withdrawn'];
const emptyRound = {name: '', scheduled: '', notes: ''};
const dateLabel = value => value ? new Date(value.replace(' ', 'T') + 'Z').toLocaleDateString() : '';
const jobLink = id => 'https://www.linkedin.com/jobs/view/' + id + '/';

async function api(path, method = 'GET', body) {
  const options = { method };
  if (body instanceof File) options.body = body;
  else if (body !== undefined) {
    options.headers = {'Content-Type': 'application/json'};
    options.body = JSON.stringify(body);
  }
  const res = await fetch('/api/' + path, options);
  const output = await res.json();
  if (!res.ok) throw Error(typeof output.detail === 'string' ? output.detail : 'Please check the form and try again.');
  return output;
}

function ResumeSection({section, entries, update}) {
  function edit(id, field, value) {
    update(entries.map(item => item.id === id ? {...item, [field]: value} : item));
  }
  return <fieldset className="resume-section">
    <legend>{section.label}</legend>
    {entries.map(item => <div className="resume-entry" key={item.id}>
      <div className="grid">
        {section.fields.map(([key, label, multiline]) => <label key={key}
          className={multiline ? 'resume-wide' : undefined}>{label}
          {multiline
            ? <textarea rows="3" value={item[key]} onChange={e => edit(item.id, key, e.target.value)}/>
            : <input value={item[key]} onChange={e => edit(item.id, key, e.target.value)}/>}
        </label>)}
      </div>
      {section.key === 'education' && <label className="resume-option"><input type="checkbox" checked={!!item.inline}
        onChange={e => edit(item.id, 'inline', e.target.checked)}/> Keep school name and grades on one line when there are no dates</label>}
      {section.key === 'activities' && <label className="resume-option"><input type="checkbox" checked={!!item.plain}
        onChange={e => edit(item.id, 'plain', e.target.checked)}/> Plain line for a course or activity without bullets</label>}
      <button type="button" onClick={() => update(entries.filter(value => value.id !== item.id))}>Remove entry</button>
    </div>)}
    <button type="button" onClick={() => update([...entries, entry()])}>{section.add}</button>
  </fieldset>;
}

function ProfileFields({value, change}) {
  const read = source => Object.fromEntries(sections.map(({key}) => [key, readEntries(key, source[key])]));
  const [entries, setEntries] = useState(() => read(value));
  const lastValue = useRef(value);
  useEffect(() => {
    if (lastValue.current !== value) {
      lastValue.current = value;
      setEntries(read(value));
    }
  }, [value]);

  function emit(next) {
    lastValue.current = next;
    change(next);
  }
  return <>
    <div className="grid">
      <label>Full name<input value={value.name} onChange={e => emit({...value, name: e.target.value})}/></label>
      <label>Contact details<input placeholder="City | Phone | Email | Portfolio"
        value={value.contact} onChange={e => emit({...value, contact: e.target.value})}/></label>
    </div>
    {sections.map(section => <ResumeSection key={section.key} section={section} entries={entries[section.key]}
      update={rows => {
        setEntries({...entries, [section.key]: rows});
        emit({...value, [section.key]: writeEntries(section.key, rows)});
      }}/>)}
  </>;
}

function App() {
  const [page, setPage] = useState('Saved Jobs');
  const [jobs, setJobs] = useState([]);
  const [profile, setProfile] = useState(null);
  const [gmail, setGmail] = useState(null);
  const [job, setJob] = useState(null);
  const [newJob, setNewJob] = useState(null);
  const [preview, setPreview] = useState(null);
  const [draft, setDraft] = useState(null);
  const [round, setRound] = useState(emptyRound);
  const [query, setQuery] = useState('');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  async function refresh() {
    const [items, inbox] = await Promise.all([api('jobs'), api('gmail')]);
    setJobs(items);
    setGmail(inbox);
  }
  useEffect(() => {
    Promise.all([refresh(), api('profile').then(setProfile)]).catch(e => setError(e.message));
    const timer = setInterval(() => refresh().catch(e => setError(e.message)), 30000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    if (preview) return () => URL.revokeObjectURL(preview);
  }, [preview]);

  async function showPreview(data) {
    const result = await fetch('/api/resumes/preview', {
      method: 'POST', headers: {'Content-Type': 'application/json'}, body: JSON.stringify({data}),
    });
    if (!result.ok) {
      const problem = await result.json();
      throw Error(typeof problem.detail === 'string' ? problem.detail : 'Could not preview the PDF.');
    }
    setPreview(URL.createObjectURL(await result.blob()));
  }

  async function run(action) {
    setBusy(true);
    setMessage('');
    setError('');
    try { await action(); }
    catch (e) { setError(e.message); }
    finally { setBusy(false); }
  }
  function navigate(tab) {
    setPage(tab);
    setNewJob(null);
    setPreview(null);
    setJob(null);
    setDraft(null);
    setMessage('');
    setError('');
  }
  async function openJob(id) {
    setPreview(null);
    setJob(await api('jobs/' + id));
    setDraft(null);
    setRound(emptyRound);
  }
  async function saveJob() {
    setJob(await api('jobs/' + job.id, 'PUT', job));
    await refresh();
  }
  const current = jobs.filter(item => Boolean(item.applied_at) === (page === 'Applications') &&
    [item.title, item.company, item.location, item.status].some(value => value.toLowerCase().includes(query.toLowerCase())));
  const nav = ['Saved Jobs', 'Applications', 'Profile'];
  return <>
    <header><div className="shell top"><a className="brand" href="/" aria-label="JobDesk home"><span>J</span>JobDesk</a>
      <nav aria-label="Workspace">{nav.map(tab => <button key={tab} disabled={busy}
        className={tab === page ? 'selected' : ''} onClick={() => navigate(tab)}>{tab}</button>)}</nav></div></header>
    <main className="shell">
      <div className="heading"><h1>{page}</h1>
        {page === 'Saved Jobs' && <div className="actions">{!job && <button className="primary" disabled={busy || !!newJob}
          onClick={() => setNewJob({...emptyJob})}>Add job by link</button>}<button disabled={busy || !gmail?.configured}
          onClick={() => run(async () => {
            const result = await api('gmail', 'POST');
            await refresh();
            setMessage('Imported ' + result.added + ' new job(s).');
          })}>Sync Gmail</button></div>}</div>
      {error && <p role="alert" className="notice error">{error}</p>}
      {message && <p role="status" className="notice">{message}</p>}
      {busy && <p role="status" className="notice">Working…</p>}
      {page === 'Profile' && profile && <section className="panel profile">
        <ProfileFields value={profile} change={setProfile}/>
        <button className="primary" disabled={busy} onClick={() => run(async () => {
          await api('profile', 'PUT', profile);
          setMessage('Profile saved.');
        })}>Save profile</button>
        {' '}<button disabled={busy} onClick={() => run(() => showPreview(profile))}>Preview PDF</button>
      </section>}
      {newJob && <section className="panel">
        <h2>Add LinkedIn job</h2>
        <form onSubmit={event => {
          event.preventDefault();
          run(async () => {
            const result = await api('jobs', 'POST', newJob);
            await openJob(result.id);
            setNewJob(null);
            setPage(result.applied ? 'Applications' : 'Saved Jobs');
            await refresh();
            setMessage(result.existing ? 'This job was already saved. Opened the existing entry.' : 'Job saved.');
          });
        }}>
          <label>LinkedIn posting URL<input type="url" required value={newJob.url}
            placeholder="https://www.linkedin.com/jobs/view/…"
            onChange={e => setNewJob({...newJob, url: e.target.value})}/></label>
          <div className="grid">{[['title', 'Role'], ['company', 'Company'], ['location', 'Location / work mode']].map(([key, label]) =>
            <label key={key}>{label}<input required={key === 'title'} value={newJob[key]}
              onChange={e => setNewJob({...newJob, [key]: e.target.value})}/></label>)}</div>
          <label>Full job description<textarea rows="5" value={newJob.description}
            onChange={e => setNewJob({...newJob, description: e.target.value})}/></label>
          <div className="actions"><button className="primary" disabled={busy}>Save job</button>
            <button type="button" disabled={busy} onClick={() => setNewJob(null)}>Cancel</button></div>
        </form>
      </section>}
      {page === 'Saved Jobs' && !job && !newJob && <section className="inbox">
        <div><strong>LinkedIn alerts</strong><p>{gmail?.configured
          ? gmail.message || 'Gmail is connected. Alerts sync every five minutes.'
          : 'Connect Gmail in your local .env file, or import a saved alert email.'}</p></div>
        <div className="actions"><label className="file">Import .eml<input type="file" accept=".eml,message/rfc822" disabled={busy}
          onChange={e => {
            const file = e.target.files[0];
            e.target.value = '';
            if (file) run(async () => {
              const result = await api('alert-file', 'POST', file);
              await refresh();
              setMessage('Imported ' + result.added + ' new job(s).');
            });
          }}/></label>
          <button disabled={busy} onClick={() => run(async () => {
            await api('sample', 'POST'); await refresh(); setProfile(await api('profile'));
          })}>Load sample</button></div>
      </section>}
      {page !== 'Profile' && !job && !newJob && <section className="panel">
        <div className="list-head"><h2>{current.length} {current.length === 1 ? 'role' : 'roles'}</h2>
          <input aria-label="Filter jobs" placeholder="Filter by role, company, or status" value={query} onChange={e => setQuery(e.target.value)}/></div>
        {current.length === 0 && <p className="empty">{page === 'Saved Jobs' ? 'No matching jobs. Import a LinkedIn alert to get started.' : 'No matching applications.'}</p>}
        {current.map(item => <button className="job-row" key={item.id} disabled={busy} onClick={() => run(() => openJob(item.id))}>
          <div><strong>{item.title}</strong><small>{[item.company, item.location, item.applied_at && dateLabel(item.applied_at)].filter(Boolean).join(' · ')}</small></div>
          <span className="pill">{item.applied_at ? item.status : item.description ? 'Description ready' : 'Needs description'}</span>
        </button>)}
      </section>}
      {page !== 'Profile' && job && <div className="details">
        <button disabled={busy} onClick={() => { setJob(null); setDraft(null); setPreview(null); }}>← Back to list</button>
        <section className="panel">
          <div className="list-head"><h2>{job.title}</h2><a className="button" href={jobLink(job.linkedin_id)} target="_blank" rel="noreferrer">Open on LinkedIn ↗</a></div>
          {job.applied_at && <p className="meta">Applied {dateLabel(job.applied_at)} · {job.status}</p>}
          <div className="grid">{[['title', 'Role'], ['company', 'Company'], ['location', 'Location / work mode']].map(([key, label]) =>
            <label key={key}>{label}<input value={job[key]} onChange={e => setJob({...job, [key]: e.target.value})}/></label>)}</div>
          <label>Full job description<textarea rows="7" placeholder="Paste the description from the LinkedIn posting" value={job.description}
            onChange={e => setJob({...job, description: e.target.value})}/></label>
          <button disabled={busy} onClick={() => run(async () => { await saveJob(); setMessage('Job details saved.'); })}>Save details</button>
        </section>
        <section className="panel"><h2>Tailored résumé</h2>
          <div className="actions">{[[true, 'Tailor with Ollama'], [false, 'Tailor without AI']].map(([ai, label]) =>
            <button className={ai ? 'primary' : ''} key={label} disabled={busy} onClick={() => run(async () => {
              await saveJob();
              const result = await api('jobs/' + job.id + '/tailor', 'POST', {ai});
              setPreview(null);
              setDraft(result.data);
            })}>{label}</button>)}</div>
          {draft && <div className="draft"><h3>Review and edit your draft</h3>
            <ProfileFields value={draft} change={setDraft}/>
            <button disabled={busy} onClick={() => run(() => showPreview(draft))}>Preview PDF</button>{' '}
            <button className="primary" disabled={busy} onClick={() => run(async () => {
              await api('jobs/' + job.id + '/resumes', 'POST', {data: draft});
              setJob(await api('jobs/' + job.id));
              setDraft(null);
              setMessage('Résumé version saved. Download it below.');
            })}>Save résumé version</button>
          </div>}
          {job.resumes.map(version => <div className="version" key={version.id}>
            <span>Version {version.id} · {dateLabel(version.created_at)}{job.used_resume === version.id ? ' · Used to apply' : ''}</span>
            <a href={'/api/resumes/' + version.id + '/pdf'}>Download PDF</a>
          </div>)}
        </section>
        <section className="panel"><h2>Application</h2>
          <form onSubmit={e => {
            e.preventDefault();
            const form = new FormData(e.currentTarget);
            run(async () => {
              const updated = await api('jobs/' + job.id + '/apply', 'POST',
                {resume_id: Number(form.get('resume')) || null, status: form.get('status')});
              setJob(updated);
              setPage('Applications');
              await refresh();
              setMessage('Application saved.');
            });
          }}>
            <div className="grid"><label>Résumé used<select name="resume" key={job.used_resume} defaultValue={job.used_resume ?? ''}>
              <option value="">Choose a version (optional)</option>
              {job.resumes.map(version => <option key={version.id} value={version.id}>Version {version.id}</option>)}</select></label>
              <label>Status<select name="status" key={job.status} defaultValue={job.applied_at ? job.status : 'Applied'}>
                {statuses.map(status => <option key={status}>{status}</option>)}</select></label></div>
            <button className="primary" disabled={busy}>{job.applied_at ? 'Update application' : 'Mark as applied'}</button>
          </form>
        </section>
        {job.applied_at && <section className="panel"><h2>Selection rounds</h2>
          {job.rounds.map(item => <article className="round" key={item.id}><strong>{item.name}</strong><p>{item.scheduled.replace('T', ' ')}</p><p>{item.notes}</p></article>)}
          <form onSubmit={e => {
            e.preventDefault();
            run(async () => {
              setJob(await api('jobs/' + job.id + '/rounds', 'POST', round));
              setRound(emptyRound);
            });
          }}>
            <div className="grid"><label>Round name<input required value={round.name} onChange={e => setRound({...round, name: e.target.value})}/></label>
              <label>Local date and time<input required type="datetime-local" value={round.scheduled} onChange={e => setRound({...round, scheduled: e.target.value})}/></label></div>
            <label>Notes, meeting link, or venue<textarea rows="2" value={round.notes} onChange={e => setRound({...round, notes: e.target.value})}/></label>
            <button disabled={busy}>Add round</button>
          </form>
        </section>}
      </div>}
      {preview && <section className="panel">
        <div className="list-head"><h2>Résumé PDF preview</h2><button onClick={() => setPreview(null)}>Close preview</button></div>
        <iframe className="pdf-preview" title="Résumé PDF preview" src={preview}/>
      </section>}
    </main>
  </>;
}

createRoot(document.getElementById('root')).render(<App/>);

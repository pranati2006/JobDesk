import React, { useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import './style.css';

const fields = [['name', 'Full name'], ['contact', 'Contact links and details'], ['education', 'Education'],
  ['skills', 'Skills'], ['projects', 'Projects'], ['experience', 'Experience']];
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

function ProfileFields({value, change}) {
  return fields.map(([key, label]) => <label key={key}>{label}
    {key === 'name'
      ? <input value={value[key]} onChange={e => change({...value, [key]: e.target.value})}/>
      : <textarea rows={key === 'projects' || key === 'experience' ? 4 : 2}
          value={value[key]} onChange={e => change({...value, [key]: e.target.value})}/>}
  </label>);
}

function App() {
  const [page, setPage] = useState('Saved Jobs');
  const [jobs, setJobs] = useState([]);
  const [profile, setProfile] = useState(null);
  const [gmail, setGmail] = useState(null);
  const [job, setJob] = useState(null);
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
    setJob(null);
    setDraft(null);
    setMessage('');
    setError('');
  }
  async function openJob(id) {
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
        {page === 'Saved Jobs' && <button className="primary" disabled={busy || !gmail?.configured}
          onClick={() => run(async () => {
            const result = await api('gmail', 'POST');
            await refresh();
            setMessage('Imported ' + result.added + ' new job(s).');
          })}>Sync Gmail</button>}</div>
      {error && <p role="alert" className="notice error">{error}</p>}
      {message && <p role="status" className="notice">{message}</p>}
      {busy && <p role="status" className="notice">Working…</p>}
      {page === 'Profile' && profile && <section className="panel profile">
        <ProfileFields value={profile} change={setProfile}/>
        <button className="primary" disabled={busy} onClick={() => run(async () => {
          await api('profile', 'PUT', profile);
          setMessage('Profile saved.');
        })}>Save profile</button>
      </section>}
      {page === 'Saved Jobs' && !job && <section className="inbox">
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
      {page !== 'Profile' && !job && <section className="panel">
        <div className="list-head"><h2>{current.length} {current.length === 1 ? 'role' : 'roles'}</h2>
          <input aria-label="Filter jobs" placeholder="Filter by role, company, or status" value={query} onChange={e => setQuery(e.target.value)}/></div>
        {current.length === 0 && <p className="empty">{page === 'Saved Jobs' ? 'No matching jobs. Import a LinkedIn alert to get started.' : 'No matching applications.'}</p>}
        {current.map(item => <button className="job-row" key={item.id} disabled={busy} onClick={() => run(() => openJob(item.id))}>
          <div><strong>{item.title}</strong><small>{[item.company, item.location, item.applied_at && dateLabel(item.applied_at)].filter(Boolean).join(' · ')}</small></div>
          <span className="pill">{item.applied_at ? item.status : item.description ? 'Description ready' : 'Needs description'}</span>
        </button>)}
      </section>}
      {page !== 'Profile' && job && <div className="details">
        <button disabled={busy} onClick={() => { setJob(null); setDraft(null); }}>← Back to list</button>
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
              setDraft(result.data);
            })}>{label}</button>)}</div>
          {draft && <div className="draft"><h3>Review and edit your draft</h3>
            <ProfileFields value={draft} change={setDraft}/>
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
    </main>
  </>;
}

createRoot(document.getElementById('root')).render(<App/>);

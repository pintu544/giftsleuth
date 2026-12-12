'use client';

import { useEffect, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import { checkedPicks, currencies, decodeShare, encodeShare, relationships } from '../lib/picks.mjs';
import type { Currency, Pick, Relationship } from '../lib/picks.mjs';

const exampleLikes = ['Coffee', 'Books', 'Music', 'Cooking'];
const networkError = 'We couldn’t get your picks. Check your connection and try again.';

type Answers = {
  relationship: Relationship;
  likes: string;
  dislikes: string;
  budget: number;
  currency: Currency;
};

type Shortlist = {
  picks: Pick[];
  currency: Currency;
  source: 'ai' | 'fallback' | 'shared';
};

const icons = {
  arrow: 'M4 12h15m-6-6 6 6-6 6',
  external: 'M7 17 17 7M7 7h10v10',
  link: 'M10 13a4 4 0 0 0 6 0l4-4a4 4 0 0 0-6-6l-2 2m2 6a4 4 0 0 0-6 0l-4 4a4 4 0 0 0 6 6l2-2',
  plus: 'M12 5v14M5 12h14',
  refresh: 'M3 12a9 9 0 1 1 2.7 6.4M3 6v6h6',
  tree: 'M12 2 6.5 9h3L4 16h6v5h4v-5h6l-5.5-7h3z',
  chevron: 'm6 9 6 6 6-6',
  whatsapp: 'M20.4 11.7a8.4 8.4 0 0 1-12.5 7.4L4 20l.9-3.7a8.4 8.4 0 1 1 15.5-4.6ZM9 8.1c-.6.1-.9.5-.9 1.2 0 2.1 2.9 5 5 5 .7 0 1.4-.5 1.5-1.1l-1.9-.9-.7.6c-1.3-.6-2-1.4-2.6-2.6l.6-.8z',
  x: 'M4 4h3.9L20 20h-3.9L4 4zm16 0-6.7 7.4M4 20l6.7-7.4',
} as const;

function Icon({ name }: { name: keyof typeof icons }) {
  return <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none"
    stroke="currentColor" strokeWidth="1.65" strokeLinecap="round" strokeLinejoin="round"><path d={icons[name]} /></svg>;
}

function track(type: 'session' | 'share', test: boolean) {
  void fetch('/api/track', {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ type, test }), keepalive: true,
  }).catch(() => {});
}

export default function Home() {
  const [likes, setLikes] = useState('');
  const [currency, setCurrency] = useState<Currency>('INR');
  const [shortlist, setShortlist] = useState<Shortlist | null>(null);
  const [editing, setEditing] = useState(false);
  const [origin, setOrigin] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [shareStatus, setShareStatus] = useState('');
  const [manualCopy, setManualCopy] = useState(false);
  const [badShare, setBadShare] = useState(false);
  const [invalidLikes, setInvalidLikes] = useState(false);
  const testMode = useRef(false);
  const sessionStarted = useRef(false);
  const pending = useRef(false);
  const lastAnswers = useRef<Answers | null>(null);
  const resultsHeading = useRef<HTMLHeadingElement>(null);
  const formHeading = useRef<HTMLHeadingElement>(null);
  const copyField = useRef<HTMLInputElement>(null);
  const submitButton = useRef<HTMLButtonElement>(null);
  const focusTarget = useRef<'results' | 'form' | null>(null);
  const showResults = shortlist !== null && !editing;
  const shared = showResults && shortlist.source === 'shared';

  useEffect(() => {
    const url = new URL(window.location.href);
    setOrigin(url.origin);
    if (!sessionStarted.current) {
      sessionStarted.current = true;
      testMode.current = url.searchParams.get('test') === '1';
      let alreadyTracked = false;
      try {
        if (testMode.current) sessionStorage.setItem('giftsleuth-test', '1');
        testMode.current ||= sessionStorage.getItem('giftsleuth-test') === '1';
        alreadyTracked = sessionStorage.getItem('giftsleuth-session') === '1';
        if (!testMode.current && !alreadyTracked) sessionStorage.setItem('giftsleuth-session', '1');
      } catch {
        // The finder still works when browser storage is unavailable.
      }
      if (!testMode.current && !alreadyTracked) track('session', false);
    }

    function readSharedCard() {
      const value = new URLSearchParams(window.location.search).get('s');
      const decoded = value === null ? null : decodeShare(value);
      setBadShare(value !== null && !decoded);
      if (decoded) {
        setShortlist({ ...decoded, source: 'shared' });
        setEditing(false);
      } else {
        setShortlist((current) => current?.source === 'shared' ? null : current);
      }
      setError('');
      setShareStatus('');
      setManualCopy(false);
    }

    readSharedCard();
    window.addEventListener('popstate', readSharedCard);
    return () => window.removeEventListener('popstate', readSharedCard);
  }, []);

  useEffect(() => {
    if (focusTarget.current === 'results' && showResults) resultsHeading.current?.focus();
    if (focusTarget.current === 'form' && !showResults) formHeading.current?.focus();
    focusTarget.current = null;
  }, [shortlist, showResults]);

  useEffect(() => {
    if (manualCopy) {
      copyField.current?.focus();
      copyField.current?.select();
    }
  }, [manualCopy]);

  async function generate(answers: Answers) {
    if (pending.current) return;
    pending.current = true;
    setBusy(true);
    setError('');
    setShareStatus('');
    setManualCopy(false);
    try {
      const test = testMode.current;
      const response = await fetch('/api/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...(test ? { 'x-giftsleuth-test': '1' } : {}) },
        body: JSON.stringify({ ...answers, test }),
        signal: AbortSignal.timeout(12_000),
      });
      const data = await response.json();
      if (!response.ok) {
        setError(typeof data?.error === 'string' ? data.error : networkError);
        return;
      }
      const picks = checkedPicks(data?.picks, answers.currency, answers.budget);
      if (!picks || !['ai', 'fallback'].includes(data?.source)) {
        setError(networkError);
        return;
      }
      focusTarget.current = 'results';
      setShortlist({ picks, currency: answers.currency, source: data.source });
      setEditing(false);
      setBadShare(false);
    } catch {
      setError(networkError);
    } finally {
      pending.current = false;
      setBusy(false);
    }
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending.current) return;
    const fields = new FormData(event.currentTarget);
    const likesInput = event.currentTarget.elements.namedItem('likes') as HTMLInputElement;
    if (!likes.trim()) {
      setInvalidLikes(true);
      likesInput.setCustomValidity('Add one thing they like.');
      likesInput.reportValidity();
      return;
    }
    const answers = {
      relationship: fields.get('relationship') as Relationship,
      likes, dislikes: String(fields.get('dislikes') ?? ''),
      budget: Number(fields.get('budget')), currency,
    };
    lastAnswers.current = answers;
    submitButton.current?.focus();
    void generate(answers);
  }

  function editForm() {
    if (shared) {
      const url = new URL(window.location.href);
      url.searchParams.delete('s');
      window.history.replaceState(null, '', url);
      setShortlist(null);
    }
    setEditing(true);
    setError('');
    focusTarget.current = 'form';
  }

  const encoded = showResults ? encodeShare(shortlist.picks, shortlist.currency) : null;
  const shareUrl = origin && encoded ? `${origin}/?s=${encoded}` : '';
  const shareText = 'Three Christmas gift ideas from GiftSleuth';
  const recordShare = () => {
    if (!testMode.current) track('share', false);
  };

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(shareUrl);
      setShareStatus('Link copied.');
      setManualCopy(false);
      recordShare();
    } catch {
      if (copyField.current) {
        copyField.current.focus();
        copyField.current.select();
      } else {
        setManualCopy(true);
      }
      setShareStatus('Copy the selected link to share your picks.');
    }
  }

  return (
    <div className="site">
      <header className="site-header">
        <div className="brand">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/gift-mark.svg" alt="" width="38" height="38" />
          <span>GiftSleuth</span>
        </div>
        <p className="occasion"><Icon name="tree" /> Christmas</p>
      </header>

      <main className={showResults ? 'workspace has-picks' : 'workspace'}>
        <div className="intro">
          <div className="intro-copy">
            {showResults ? (
              <h1>{shared ? 'A Christmas' : 'Your Christmas'} <em>shortlist.</em></h1>
            ) : (
              <>
                <h1>Find their <em>Christmas gift.</em></h1>
                <p>Tell us what they love. Get three thoughtful gift ideas within your budget.</p>
              </>
            )}
          </div>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img className="gift-art" src="/wrapped-gift.svg" alt="" width="360" height="270" />
        </div>

        <div className="work-panel">
          {showResults ? (
            <section aria-labelledby="picks-heading">
              <div className="results-heading">
                <h2 id="picks-heading" ref={resultsHeading} tabIndex={-1}>{shared ? 'Shared gift picks' : 'Your gift picks'}</h2>
                {!shared && (
                  <button className="secondary regenerate" type="button" aria-disabled={busy}
                    onClick={() => lastAnswers.current && void generate(lastAnswers.current)}>
                    <Icon name="refresh" /> Regenerate
                  </button>
                )}
              </div>
              {shareUrl && (
                <div className="share">
                  <div className="share-actions" role="group" aria-label="Share these gift picks">
                    <button type="button" className="secondary share-copy" onClick={() => void copyLink()}><Icon name="link" /> Copy link</button>
                    <a className="secondary" href={`https://wa.me/?text=${encodeURIComponent(`${shareText}: ${shareUrl}`)}`}
                      target="_blank" rel="noopener noreferrer" onClick={recordShare}><Icon name="whatsapp" /> WhatsApp</a>
                    <a className="secondary" href={`https://twitter.com/intent/tweet?${new URLSearchParams({ text: shareText, url: shareUrl })}`}
                      target="_blank" rel="noopener noreferrer" onClick={recordShare} aria-label="Share on X"><Icon name="x" /> X</a>
                  </div>
                  <p className="share-status" role="status">{shareStatus}</p>
                  {manualCopy && <input className="copy-field" aria-label="Link to these gift picks" ref={copyField}
                    value={shareUrl} readOnly onCopy={recordShare} />}
                </div>
              )}
              {busy && <p className="feedback" aria-hidden="true">Looking for three fresh gift ideas…</p>}
              {error && <p className="feedback error" role="alert">{error}</p>}
              {shortlist.source === 'fallback' && <p className="source-note">Curated picks — AI is taking a breather</p>}
              <ul className="picks" role="list" aria-busy={busy}>
                {shortlist.picks.map((pick) => (
                  <li className="gift-pick" key={pick.name}>
                    <div className="pick-heading">
                      <h3>{pick.name}</h3>
                      <p className="estimate"><strong>{pick.priceBand}</strong><span>Estimate</span></p>
                    </div>
                    <p className="why">{pick.why}</p>
                    <p className="risk"><strong>Note</strong> {pick.risk}</p>
                    <a className="buy" href={pick.searchUrl} target="_blank" rel="noopener noreferrer"
                      aria-label={`Search to buy ${pick.name}`}>Search to buy <Icon name="external" /></a>
                  </li>
                ))}
              </ul>
              <button type="button" className={shared ? 'primary' : 'secondary edit'} onClick={editForm} disabled={busy}>
                {shared ? 'Make your own' : 'Edit gift details'} <Icon name="arrow" />
              </button>
            </section>
          ) : (
            <form action="/api/generate" method="post" onSubmit={submit} aria-labelledby="form-heading">
              <h2 id="form-heading" ref={formHeading} tabIndex={-1}>The gift details</h2>
              {badShare && <p className="feedback error" role="status">This gift link couldn’t be opened. You can make your own below.</p>}
              <fieldset className="form-fields" disabled={busy}>
                <legend className="visually-hidden">Recipient and budget</legend>
                <div className="field">
                  <label htmlFor="relationship">Who’s it for?</label>
                  <div className="select-wrap">
                    <select id="relationship" name="relationship" required defaultValue={lastAnswers.current?.relationship ?? ''}>
                      <option value="" disabled>Choose a relationship</option>
                      {relationships.map((relationship) => <option value={relationship} key={relationship}>
                        {relationship[0].toUpperCase() + relationship.slice(1)}
                      </option>)}
                    </select>
                    <Icon name="chevron" />
                  </div>
                </div>

                <div className="field">
                  <label htmlFor="likes">What do they like?</label>
                  <input id="likes" name="likes" type="text" maxLength={200} required value={likes}
                    placeholder="e.g. Good coffee and old records" aria-invalid={invalidLikes || undefined}
                    onChange={(event) => {
                      event.currentTarget.setCustomValidity('');
                      setInvalidLikes(false);
                      setLikes(event.currentTarget.value);
                    }} />
                  <div className="examples" role="group" aria-label="Add an example interest">
                    {exampleLikes.map((example) => {
                      const item = example.toLowerCase();
                      const current = likes.trim();
                      const next = current ? `${current.replace(/,\s*$/, '')}, ${item}` : item;
                      const selected = current.split(',').some((part) => part.trim().toLowerCase() === item);
                      return (
                        <button key={example} type="button" className="chip" aria-disabled={selected || next.length > 200}
                          onClick={() => {
                            if (selected || next.length > 200) return;
                            const input = document.getElementById('likes') as HTMLInputElement;
                            input.setCustomValidity('');
                            setInvalidLikes(false);
                            setLikes(next);
                          }}>
                          <Icon name="plus" /> {example}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="field">
                  <label htmlFor="dislikes">Anything to avoid? <span className="optional">Optional</span></label>
                  <input id="dislikes" name="dislikes" type="text" maxLength={200}
                    defaultValue={lastAnswers.current?.dislikes ?? ''} placeholder="e.g. Candles or strong scents" />
                </div>

                <div className="budget-row">
                  <div className="field">
                    <label htmlFor="budget">Your budget</label>
                    <div className="budget-input">
                      <span aria-hidden="true">{currency === 'INR' ? '₹' : '$'}</span>
                      <input id="budget" name="budget" type="number" inputMode="decimal" required min={1} max={1_000_000}
                        step="any" placeholder={currency === 'INR' ? '1,500' : '25'} defaultValue={lastAnswers.current?.budget} />
                    </div>
                  </div>
                  <fieldset className="currencies">
                    <legend className="visually-hidden">Currency</legend>
                    {currencies.map((unit) => (
                      <label key={unit}>
                        <input type="radio" name="currency" value={unit} checked={currency === unit} onChange={() => setCurrency(unit)} />
                        <span>{unit}</span>
                      </label>
                    ))}
                  </fieldset>
                </div>
              </fieldset>

              <button className="primary" type="submit" aria-disabled={busy} ref={submitButton}>
                {busy ? 'Finding your picks…' : 'Find gift ideas'} <Icon name="arrow" />
              </button>
              <p className="form-status" role="status">{busy ? 'Looking for three ideas that fit your budget.' : ''}</p>
              {error && <div className="feedback error">
                <p role="alert">{error}</p>
                <button type="submit" className="secondary" onClick={() => submitButton.current?.focus()}>Try again</button>
              </div>}
            </form>
          )}
          <p className="visually-hidden" role="status">
            {showResults && (busy ? 'Looking for three fresh gift ideas.' : !error ? 'Three gift picks are ready.' : '')}
          </p>
        </div>
      </main>

      <footer className="site-footer">
        <p>Prices are estimates. Links open store searches.</p>
        <p>Built for <strong>Merry Shipmas</strong></p>
      </footer>
    </div>
  );
}

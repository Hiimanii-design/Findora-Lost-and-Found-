import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Loader2, UploadCloud, Sparkles, ShieldCheck, X } from 'lucide-react';
import { callFunction, loadCategories, uploadPhoto } from '@/lib/api';
import { CONTACT_METHODS, FALLBACK_CATEGORIES } from '@/lib/constants';
import { cn } from '@/lib/utils';
import { useAuth } from '@/lib/AuthContext';

export default function ReportItem() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const [categories, setCategories] = useState(FALLBACK_CATEGORIES);
  const [form, setForm] = useState({
    type: 'lost',
    title: '',
    category: FALLBACK_CATEGORIES[0].name,
    description: '',
    location: '',
    occurred_at: '',
    contact_method: 'in_app',
    contact_value: '',
    identifying_details: '',
    reporter_name: '',
  });
  const [file, setFile] = useState(null);
  const [preview, setPreview] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    loadCategories().then((rows) => {
      if (!rows.length) return;
      setCategories(rows);
      setForm((prev) => ({ ...prev, category: rows[0].name }));
    });
  }, []);

  useEffect(() => {
    if (user?.full_name) setForm((prev) => ({ ...prev, reporter_name: prev.reporter_name || user.full_name }));
  }, [user?.full_name]);

  const update = (key, value) => setForm((prev) => ({ ...prev, [key]: value }));

  const pickFile = (event) => {
    const chosen = event.target.files?.[0];
    if (!chosen) return;
    if (!chosen.type.startsWith('image/')) {
      setError('Please choose an image file (JPG, PNG or WebP).');
      return;
    }
    if (chosen.size > 6 * 1024 * 1024) {
      setError('That image is larger than 6 MB. Please choose a smaller one.');
      return;
    }
    setError('');
    setFile(chosen);
    setPreview(URL.createObjectURL(chosen));
  };

  const submit = async (event) => {
    event.preventDefault();
    setError('');

    if (form.title.trim().length < 3) return setError('Please give the item a clear name.');
    if (form.description.trim().length < 10) return setError('Please add a public description of at least 10 characters.');
    if (!form.location.trim()) return setError('Please add the general location.');
    if (!form.occurred_at) return setError('Please add the date and approximate time.');
    if (form.type === 'found' && form.identifying_details.trim().length < 12) {
      return setError('For found items, add a private identifying detail only the real owner would know.');
    }
    if (form.type === 'found' && form.contact_value.trim().length < 3) {
      return setError('Please add a safe contact detail for the handover.');
    }

    setBusy(true);
    try {
      let imageUrl = '';
      if (file) imageUrl = await uploadPhoto(file);

      const { data, error: failure } = await callFunction('createItemPost', {
        ...form,
        occurred_at: new Date(form.occurred_at).toISOString(),
        image_url: imageUrl,
      });
      setBusy(false);
      if (failure) {
        setError(failure);
        return;
      }
      navigate('/items/' + data.item.id);
    } catch (uploadError) {
      setBusy(false);
      setError(uploadError?.message || 'We could not upload that image. Please try again.');
    }
  };

  const isFound = form.type === 'found';

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <header className="soft-card p-5">
        <h1 className="font-display text-2xl font-extrabold tracking-tight text-slate-900">Report an item</h1>
        <p className="mt-1 text-sm text-slate-500">
          Two minutes now can save someone weeks of worry. Only the public details below ever appear in the feed.
        </p>
      </header>

      <form onSubmit={submit} className="space-y-5">
        <div className="soft-card p-5">
          <span className="text-[10px] font-extrabold uppercase tracking-wide text-slate-400">1. What happened?</span>
          <div className="mt-3 grid gap-3 sm:grid-cols-2">
            {[
              { value: 'lost', label: "I lost something", hint: 'Ask the community to look out for it' },
              { value: 'found', label: 'I found something', hint: 'Help it get back to its owner' },
            ].map((option) => (
              <button
                key={option.value}
                type="button"
                onClick={() => update('type', option.value)}
                className={cn(
                  'rounded-2xl border px-4 py-3.5 text-left transition',
                  form.type === option.value
                    ? 'border-violet-400 bg-violet-50 ring-2 ring-violet-200'
                    : 'border-border hover:border-violet-200',
                )}
              >
                <div className="text-sm font-extrabold text-slate-900">{option.label}</div>
                <div className="mt-0.5 text-xs text-slate-500">{option.hint}</div>
              </button>
            ))}
          </div>
        </div>

        <div className="soft-card space-y-4 p-5">
          <span className="text-[10px] font-extrabold uppercase tracking-wide text-slate-400">
            2. The item &amp; where it was {isFound ? 'found' : 'lost'}
          </span>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <label className="text-sm font-bold text-slate-700">Item name</label>
              <input
                value={form.title}
                onChange={(event) => update('title', event.target.value)}
                maxLength={90}
                placeholder="Navy blue Hydro Flask, 32oz"
                className="w-full rounded-2xl border border-border bg-white px-3.5 py-2.5 text-sm outline-none focus:border-violet-400"
              />
            </div>
            <div className="space-y-1.5">
              <label className="text-sm font-bold text-slate-700">Category</label>
              <select
                value={form.category}
                onChange={(event) => update('category', event.target.value)}
                className="w-full rounded-2xl border border-border bg-white px-3.5 py-2.5 text-sm outline-none focus:border-violet-400"
              >
                {categories.map((entry) => (
                  <option key={entry.name} value={entry.name}>
                    {(entry.emoji ? entry.emoji + ' ' : '') + entry.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="text-sm font-bold text-slate-700">Public description</label>
            <textarea
              rows={3}
              value={form.description}
              onChange={(event) => update('description', event.target.value)}
              maxLength={600}
              placeholder="Describe it the way a stranger would recognise it — avoid details only you would know."
              className="w-full rounded-2xl border border-border bg-white px-3.5 py-2.5 text-sm outline-none focus:border-violet-400"
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <label className="text-sm font-bold text-slate-700">General location</label>
              <input
                value={form.location}
                onChange={(event) => update('location', event.target.value)}
                maxLength={120}
                placeholder="Central Library, 2nd floor"
                className="w-full rounded-2xl border border-border bg-white px-3.5 py-2.5 text-sm outline-none focus:border-violet-400"
              />
            </div>
            <div className="space-y-1.5">
              <label className="text-sm font-bold text-slate-700">Date &amp; approximate time</label>
              <input
                type="datetime-local"
                value={form.occurred_at}
                onChange={(event) => update('occurred_at', event.target.value)}
                className="w-full rounded-2xl border border-border bg-white px-3.5 py-2.5 text-sm outline-none focus:border-violet-400"
              />
            </div>
          </div>

          <div className="space-y-2">
            <label className="text-sm font-bold text-slate-700">Photo (optional)</label>
            <div className="flex items-center gap-4">
              {preview ? (
                <div className="relative h-24 w-24 overflow-hidden rounded-2xl ring-1 ring-border">
                  <img src={preview} alt="Selected item" className="h-full w-full object-cover" />
                  <button
                    type="button"
                    onClick={() => {
                      setFile(null);
                      setPreview('');
                    }}
                    className="absolute right-1 top-1 rounded-full bg-white/90 p-1 text-slate-600"
                    aria-label="Remove photo"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
              ) : (
                <label className="flex h-24 w-24 cursor-pointer flex-col items-center justify-center gap-1 rounded-2xl border border-dashed border-violet-300 bg-violet-50/60 text-[10px] font-bold text-violet-600">
                  <UploadCloud className="h-5 w-5" />
                  Add photo
                  <input type="file" accept="image/*" onChange={pickFile} className="hidden" />
                </label>
              )}
              <p className="text-xs text-slate-500">
                Photos are stored publicly — anyone with the link can open them, which is what lets people recognise the item.
              </p>
            </div>
          </div>
        </div>

        <div className="soft-card space-y-4 p-5">
          <span className="flex items-center gap-2 text-[10px] font-extrabold uppercase tracking-wide text-slate-400">
            <ShieldCheck className="h-3.5 w-3.5 text-violet-500" />
            3. Private verification details
          </span>

          {isFound ? (
            <>
              <div className="space-y-1.5">
                <label className="text-sm font-bold text-slate-700">
                  Describe something only the real owner would know
                </label>
                <textarea
                  rows={3}
                  value={form.identifying_details}
                  onChange={(event) => update('identifying_details', event.target.value)}
                  maxLength={1200}
                  placeholder="A small white star sticker near the base, a scratch on the upper-right corner, a name tag inside the lid…"
                  className="w-full rounded-2xl border border-border bg-white px-3.5 py-2.5 text-sm outline-none focus:border-violet-400"
                />
                <p className="text-xs text-slate-500">
                  This never appears in the feed or in the item page. Findora uses it to generate claim questions and to
                  verify ownership.
                </p>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <label className="text-sm font-bold text-slate-700">Handover contact via</label>
                  <select
                    value={form.contact_method}
                    onChange={(event) => update('contact_method', event.target.value)}
                    className="w-full rounded-2xl border border-border bg-white px-3.5 py-2.5 text-sm outline-none focus:border-violet-400"
                  >
                    {CONTACT_METHODS.map((method) => (
                      <option key={method.value} value={method.value}>
                        {method.label}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="space-y-1.5">
                  <label className="text-sm font-bold text-slate-700">Contact detail (private)</label>
                  <input
                    value={form.contact_value}
                    onChange={(event) => update('contact_value', event.target.value)}
                    maxLength={160}
                    placeholder="Revealed only after a claim is approved"
                    className="w-full rounded-2xl border border-border bg-white px-3.5 py-2.5 text-sm outline-none focus:border-violet-400"
                  />
                </div>
              </div>
            </>
          ) : (
            <div className="space-y-1.5">
              <label className="text-sm font-bold text-slate-700">Anything only an administrator should see?</label>
              <textarea
                rows={2}
                value={form.identifying_details}
                onChange={(event) => update('identifying_details', event.target.value)}
                maxLength={1200}
                placeholder="Serial number, engraving, contents inside — optional"
                className="w-full rounded-2xl border border-border bg-white px-3.5 py-2.5 text-sm outline-none focus:border-violet-400"
              />
            </div>
          )}

          <div className="space-y-1.5">
            <label className="text-sm font-bold text-slate-700">Display name on the post</label>
            <input
              value={form.reporter_name}
              onChange={(event) => update('reporter_name', event.target.value)}
              maxLength={60}
              placeholder={user?.full_name || 'Your name'}
              className="w-full rounded-2xl border border-border bg-white px-3.5 py-2.5 text-sm outline-none focus:border-violet-400"
            />
          </div>
        </div>

        {error && <p className="rounded-2xl bg-rose-50 px-4 py-3 text-sm font-semibold text-rose-600">{error}</p>}

        <div className="flex flex-wrap items-center gap-3">
          <button type="submit" disabled={busy} className="gradient-button disabled:opacity-60">
            {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
            {busy ? 'Publishing…' : 'Publish to the feed'}
          </button>
          <p className="text-xs text-slate-500">
            {isFound
              ? 'We generate a few verification questions from your private detail automatically.'
              : 'An administrator can help verify ownership if your item turns up.'}
          </p>
        </div>
      </form>
    </div>
  );
}
'use client';

import { useEffect, useState } from 'react';
import { toast } from 'sonner';
import { Ban, CalendarDays, ImageIcon, MapPin, Pencil, Plus, Trash2, Users, X } from 'lucide-react';
import { Button } from '../../../components/ui/Button';
import { Card } from '../../../components/ui/Card';
import { DateTimeInput, ErrorNote, FormField, inputClass, Modal, SubmitButton } from '../../../components/Modal';
import { ImageUploadButton, imageProblem } from '../../../components/ImagePicker';
import { Skeleton } from '../../../components/Skeleton';
import { useConfirm } from '../../../components/ConfirmProvider';
import { useT } from '../../../components/I18nProvider';
import { formatDateTime, gymFetch, postJson, uploadImage, useGymId } from '../../lib/gym-api';
import { errorMessage, useGymData } from '../../lib/use-gym-data';
import { useCapabilities } from '../CapabilityProvider';

const CATEGORIES = [['competition', 'Competition'], ['class', 'Class / workshop'], ['social', 'Social / meetup'], ['outdoor', 'Outdoor (run, hike, trek)'], ['seminar', 'Seminar / talk'], ['other', 'Other']];
const CATEGORY_LABEL = Object.fromEntries(CATEGORIES);
const STATE_STYLES = { upcoming: 'bg-sky-500/15 text-sky-300', ongoing: 'bg-green-500/15 text-green-300', past: 'bg-white/10 text-gray-400', cancelled: 'bg-red-500/15 text-red-300' };
const STATE_LABEL = { upcoming: 'Upcoming', ongoing: 'Happening now', past: 'Past', cancelled: 'Cancelled' };

/** ISO string -> value for <input type="datetime-local"> in the browser's timezone. */
function toLocalInput(value) {
  if (!value) return '';
  const date = new Date(value);
  return new Date(date.getTime() - date.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
}
const fromLocalInput = (value) => (value ? new Date(value).toISOString() : null);

function EventForm({ gymId, event, onClose, onSaved }) {
  const t = useT();
  const isEdit = Boolean(event);
  const [values, setValues] = useState(() => ({
    title: event?.title || '',
    description: event?.description || '',
    category: event?.category || 'other',
    location: event?.location || '',
    starts_at: toLocalInput(event?.starts_at),
    ends_at: toLocalInput(event?.ends_at),
    capacity: event?.capacity ?? '',
    announce: true,
  }));
  const [cover, setCover] = useState(null);
  const [preview, setPreview] = useState(event?.cover_url || '');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const set = (key) => (e) => setValues((v) => ({ ...v, [key]: e.target.type === 'checkbox' ? e.target.checked : e.target.value }));

  useEffect(() => () => { if (preview.startsWith('blob:')) URL.revokeObjectURL(preview); }, [preview]);

  const pickCover = (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    const problem = imageProblem(file, t);
    if (problem) return setError(problem);
    if (file) { setCover(file); setPreview(URL.createObjectURL(file)); setError(''); }
  };

  const submit = async (e) => {
    e.preventDefault();
    if (!values.starts_at) return setError(t('Choose when the event starts.'));
    setBusy(true); setError('');
    const body = {
      title: values.title, description: values.description, category: values.category, location: values.location,
      starts_at: fromLocalInput(values.starts_at), ends_at: fromLocalInput(values.ends_at),
      capacity: values.capacity === '' ? null : Number(values.capacity),
    };
    let saved;
    try {
      saved = isEdit
        ? await postJson(gymId, `/events/${event.id}`, body, 'PATCH')
        : await postJson(gymId, '/events', { ...body, announce: values.announce });
    } catch (err) { setError(err.message); setBusy(false); return; }
    if (cover) {
      try {
        await uploadImage(gymId, `/events/${saved.id}/cover`, cover);
      } catch (err) {
        // The event itself is saved; only the picture is missing.
        toast.error(t('Event saved, but the cover picture failed: {message}', { message: err.message }));
        onSaved();
        return;
      }
    }
    toast.success(isEdit ? t('Event updated') : values.announce ? t('Event created and members notified') : t('Event created'));
    onSaved();
  };

  return (
    <Modal title={isEdit ? t('Edit event') : t('New event')} description={t('Members see events in the app, under their gym.')} onClose={onClose} size="max-w-2xl">
      <form onSubmit={submit} className="space-y-4">
        <FormField label={t('Title')}><input required maxLength={120} className={inputClass} value={values.title} onChange={set('title')} placeholder={t('e.g. Deadlift challenge')} /></FormField>
        <FormField label={t('Description')} hint={`${values.description.length}/4000`}><textarea rows={4} maxLength={4000} className={inputClass} value={values.description} onChange={set('description')} placeholder={t('What happens, who it is for, what to bring')} /></FormField>
        <div className="grid gap-4 sm:grid-cols-2">
          <FormField label={t('Category')}><select className={inputClass} value={values.category} onChange={set('category')}>{CATEGORIES.map(([value, label]) => <option key={value} value={value}>{t(label)}</option>)}</select></FormField>
          <FormField label={t('Location')}><input maxLength={200} className={inputClass} value={values.location} onChange={set('location')} placeholder={t('e.g. Main floor, or Shivapuri trail')} /></FormField>
          <FormField label={t('Starts')}><DateTimeInput required value={values.starts_at} onChange={set('starts_at')} /></FormField>
          <FormField label={t('Ends (optional)')}><DateTimeInput value={values.ends_at} onChange={set('ends_at')} /></FormField>
          <FormField label={t('Spots (optional)')} hint={t('Leave empty for no limit.')}><input type="number" min={1} className={inputClass} value={values.capacity} onChange={set('capacity')} /></FormField>
        </div>
        <FormField label={t('Cover picture')}>
          <div className="mt-1 flex items-center gap-4">
            <div className="flex h-20 w-32 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-white/5">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              {preview ? <img src={preview} alt="" className="h-full w-full object-cover" /> : <ImageIcon className="h-6 w-6 text-gray-500" />}
            </div>
            <label className="cursor-pointer rounded-lg border border-white/10 px-3 py-2 text-sm hover:bg-white/5">
              {preview ? t('Change picture') : t('Choose picture')}
              <input type="file" accept="image/jpeg,image/png,image/webp,image/heic,image/heif" className="hidden" onChange={pickCover} />
            </label>
          </div>
        </FormField>
        {!isEdit && <label className="flex items-center gap-2 text-sm"><input type="checkbox" className="accent-orange-500" checked={values.announce} onChange={set('announce')} />{t('Notify active members (in the app and by push)')}</label>}
        <ErrorNote message={error} />
        <div className="flex justify-end gap-3"><Button type="button" variant="outline" onClick={onClose}>{t('Cancel')}</Button><SubmitButton busy={busy}>{isEdit ? t('Save') : t('Create event')}</SubmitButton></div>
      </form>
    </Modal>
  );
}

function PhotosModal({ gymId, event, onClose, onChanged }) {
  const t = useT();
  const confirm = useConfirm();
  const [current, setCurrent] = useState(event);
  const update = (next) => { setCurrent(next); onChanged(); };

  const remove = async (photo) => {
    if (!(await confirm({ title: t('Remove photo?'), message: t('Members will no longer see it.'), confirmLabel: t('Remove') }))) return;
    try {
      update(await gymFetch(gymId, `/events/${event.id}/photos/${photo.id}`, { method: 'DELETE' }));
    } catch (err) { toast.error(err.message); }
  };

  return (
    <Modal title={t('Photos: {title}', { title: event.title })} description={t('Posters before the event, pictures from the day after it. Up to 20.')} onClose={onClose} size="max-w-3xl">
      <div className="space-y-4">
        <ImageUploadButton multiple label={t('Add photos')} disabled={current.photos.length >= 20}
          onUpload={async (file) => update(await uploadImage(gymId, `/events/${event.id}/photos`, file))} />
        {!current.photos.length ? (
          <p className="rounded-xl bg-white/5 p-8 text-center text-sm text-gray-400">{t('No photos yet.')}</p>
        ) : (
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {current.photos.map((photo) => (
              <div key={photo.id} className="group relative aspect-square overflow-hidden rounded-lg bg-white/5">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={photo.thumbnail_url} alt="" className="h-full w-full object-cover" loading="lazy" />
                <button type="button" onClick={() => remove(photo)} aria-label={t('Remove photo')} title={t('Remove photo')}
                  className="absolute right-1.5 top-1.5 flex h-9 w-9 items-center justify-center rounded-full bg-black/70 text-red-300 hover:bg-black">
                  <X className="h-4 w-4" />
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
    </Modal>
  );
}

function EventsSkeleton() {
  return (
    <div className="space-y-3" aria-hidden="true">
      {[0, 1, 2].map((i) => (
        <Card key={i} className="border-white/10 bg-[#151515] p-5">
          <div className="flex gap-4">
            <Skeleton className="h-24 w-36 shrink-0 rounded-lg" />
            <div className="flex-1 space-y-3"><Skeleton className="h-3 w-24" /><Skeleton className="h-5 w-1/2" /><Skeleton className="h-3 w-3/4" /><Skeleton className="h-3 w-1/3" /></div>
          </div>
        </Card>
      ))}
    </div>
  );
}

export default function EventsPage() {
  const gymId = useGymId();
  const t = useT();
  const confirm = useConfirm();
  const { can } = useCapabilities();
  const [editing, setEditing] = useState(null);
  const [photosOf, setPhotosOf] = useState(null);
  const { data: events, error: loadError, mutate } = useGymData('/events');
  const error = errorMessage(loadError);
  const canManage = can('notices.manage');

  const cancelEvent = async (event) => {
    if (!(await confirm({ title: t('Cancel this event?'), message: t('Members who said they are going get a notification. It stays in the list as cancelled.'), confirmLabel: t('Cancel event') }))) return;
    try { await postJson(gymId, `/events/${event.id}`, { is_cancelled: true }, 'PATCH'); toast.success(t('Event cancelled')); mutate(); } catch (err) { toast.error(err.message); }
  };
  const deleteEvent = async (event) => {
    if (!(await confirm({ title: t('Delete this event?'), message: t('The event and its photos are removed for good.'), confirmLabel: t('Delete') }))) return;
    try { await gymFetch(gymId, `/events/${event.id}`, { method: 'DELETE' }); toast.success(t('Event deleted')); mutate(); } catch (err) { toast.error(err.message); }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div><p className="text-sm text-orange-400">{t('Communication')}</p><h1 className="mt-1 text-3xl font-semibold">{t('Events')}</h1><p className="mt-1 text-sm text-gray-400">{t('Competitions, classes, treks and meetups. Members see them in the app and can say they are going.')}</p></div>
        {canManage && <Button onClick={() => setEditing('new')} className="bg-orange-500 text-black hover:bg-orange-400"><Plus className="mr-1 h-4 w-4" />{t('New event')}</Button>}
      </div>
      {error && <p className="text-sm text-red-300">{error}</p>}
      {!events ? (error ? null : <EventsSkeleton />) : !events.length ? (
        <Card className="border-white/10 bg-[#151515] p-10 text-center text-gray-400">
          <CalendarDays className="mx-auto mb-3 h-8 w-8 text-gray-500" />
          <p>{t('No events yet. Plan a competition, class or trek for your members.')}</p>
          {canManage && <Button onClick={() => setEditing('new')} className="mt-4 bg-orange-500 text-black hover:bg-orange-400">{t('New event')}</Button>}
        </Card>
      ) : (
        <div className="space-y-3">
          {events.map((event) => (
            <Card key={event.id} className="border-white/10 bg-[#151515] p-5">
              <div className="flex flex-col gap-4 sm:flex-row">
                <div className="flex h-28 w-full shrink-0 items-center justify-center overflow-hidden rounded-lg bg-white/5 sm:h-24 sm:w-36">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  {event.cover_url ? <img src={event.cover_url} alt="" className="h-full w-full object-cover" loading="lazy" /> : <CalendarDays className="h-7 w-7 text-gray-500" />}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <span className={`rounded-full px-2 py-0.5 ${STATE_STYLES[event.state]}`}>{t(STATE_LABEL[event.state] || event.state)}</span>
                    <span className="text-gray-400">{t(CATEGORY_LABEL[event.category] || event.category)}</span>
                  </div>
                  <h2 className="mt-2 break-words text-lg font-medium">{event.title}</h2>
                  {event.description && <p className="mt-1 line-clamp-2 whitespace-pre-line break-words text-sm text-gray-400">{event.description}</p>}
                  <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-xs text-gray-500">
                    <span className="flex items-center gap-1"><CalendarDays className="h-3 w-3" />{formatDateTime(event.starts_at)}{event.ends_at ? ` – ${formatDateTime(event.ends_at)}` : ''}</span>
                    {event.location && <span className="flex items-center gap-1"><MapPin className="h-3 w-3" />{event.location}</span>}
                    <span className="flex items-center gap-1 tabular-nums"><Users className="h-3 w-3" />{event.capacity ? t('{going} of {capacity} going', { going: event.going_count, capacity: event.capacity }) : t('{going} going', { going: event.going_count })}</span>
                    <span className="flex items-center gap-1"><ImageIcon className="h-3 w-3" />{t('{count} photo(s)', { count: event.photos.length })}</span>
                  </div>
                </div>
                {canManage && (
                  <div className="flex shrink-0 flex-wrap gap-2 sm:flex-col">
                    <Button size="sm" variant="outline" onClick={() => setEditing(event)}><Pencil className="mr-1 h-3 w-3" />{t('Edit')}</Button>
                    <Button size="sm" variant="outline" onClick={() => setPhotosOf(event)}><ImageIcon className="mr-1 h-3 w-3" />{t('Photos')}</Button>
                    {event.state === 'upcoming' && <Button size="sm" variant="outline" onClick={() => cancelEvent(event)}><Ban className="mr-1 h-3 w-3 text-amber-300" />{t('Cancel event')}</Button>}
                    <Button size="sm" variant="outline" onClick={() => deleteEvent(event)} aria-label={t('Delete')} title={t('Delete')}><Trash2 className="h-3 w-3 text-red-400" /></Button>
                  </div>
                )}
              </div>
            </Card>
          ))}
        </div>
      )}
      {editing && <EventForm gymId={gymId} event={editing === 'new' ? null : editing} onClose={() => setEditing(null)} onSaved={() => { setEditing(null); mutate(); }} />}
      {photosOf && <PhotosModal gymId={gymId} event={photosOf} onClose={() => setPhotosOf(null)} onChanged={() => mutate()} />}
    </div>
  );
}

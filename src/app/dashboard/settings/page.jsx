'use client';
import { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import { useForm, useWatch } from 'react-hook-form';
import { z } from 'zod';
import { zodResolver } from '@hookform/resolvers/zod';
import { toast } from 'sonner';
import { Button } from '../../../components/ui/Button';
import { Card, CardContent, CardHeader } from '../../../components/ui/Card';
import { Skeleton } from '../../../components/Skeleton';
import { useT } from '../../../components/I18nProvider';
import { apiFetch } from '../../lib/api';
import { gymFetch, uploadImage, useGymId } from '../../lib/gym-api';
import { errorMessage, useGymData } from '../../lib/use-gym-data';
import { ImageUploadButton } from '../../../components/ImagePicker';
import { useConfirm } from '../../../components/ConfirmProvider';

const schema = z.object({
  name: z.string().min(1, 'Gym name is required'),
  location: z.string().min(1, 'Location is required'),
  timezone: z.string().min(1, 'Choose a time zone'),
  logo: z.string().url('Enter a valid logo URL').or(z.literal('')),
  facilities: z.string(),
  hours: z.string(),
});

const FIELDS = [['name', 'Gym name'], ['logo', 'Logo URL'], ['location', 'Location'], ['timezone', 'Timezone'], ['hours', 'Hours'], ['facilities', 'Facilities (comma separated)']];

/** Photos of the gym members see in the app (stored in Cloudinary). */
function GymPhotos({ gymId }) {
  const t = useT();
  const confirm = useConfirm();
  const { data: photos, error, mutate } = useGymData('/photos');
  const remove = async (photo) => {
    if (!(await confirm({ title: t('Remove photo?'), message: t('Members will no longer see it.'), confirmLabel: t('Remove') }))) return;
    try { mutate(await gymFetch(gymId, `/photos/${photo.id}`, { method: 'DELETE' }), { revalidate: false }); } catch (e) { toast.error(e.message); }
  };
  return (
    <Card className="border-white/10 bg-[#151515]">
      <CardHeader>
        <div className="flex items-center justify-between gap-3">
          <div><h2 className="font-medium">{t('Photos')}</h2><p className="mt-1 text-xs text-gray-400">{t('Show members your floor, equipment and classes. Up to 12.')}</p></div>
          <ImageUploadButton multiple label={t('Add photos')} disabled={!photos || photos.length >= 12}
            onUpload={async (file) => mutate(await uploadImage(gymId, '/photos', file), { revalidate: false })} />
        </div>
      </CardHeader>
      <CardContent>
        {error && <p className="text-sm text-red-300">{errorMessage(error)}</p>}
        {!photos ? (error ? null : <div className="grid grid-cols-2 gap-3 sm:grid-cols-4" aria-hidden="true">{[0, 1, 2, 3].map((i) => <Skeleton key={i} className="aspect-[4/3] w-full rounded-lg" />)}</div>)
          : !photos.length ? <p className="rounded-xl bg-white/5 p-8 text-center text-sm text-gray-400">{t('No photos yet. Add a few so members know what to expect.')}</p>
          : (
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              {photos.map((photo) => (
                <div key={photo.id} className="relative aspect-[4/3] overflow-hidden rounded-lg bg-white/5">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={photo.thumbnail_url} alt={photo.caption || ''} className="h-full w-full object-cover" loading="lazy" />
                  <button type="button" onClick={() => remove(photo)} aria-label={t('Remove photo')} title={t('Remove photo')}
                    className="absolute right-1.5 top-1.5 flex h-9 w-9 items-center justify-center rounded-full bg-black/70 text-red-300 hover:bg-black"><X className="h-4 w-4" /></button>
                </div>
              ))}
            </div>
          )}
      </CardContent>
    </Card>
  );
}

export default function SettingsPage() {
  const t = useT();
  const gymId = useGymId();
  const [error, setError] = useState('');
  const [loaded, setLoaded] = useState(false);
  const { register, handleSubmit, reset, setValue, control, formState: { errors, isSubmitting } } = useForm({ resolver: zodResolver(schema) });
  const logo = useWatch({ control, name: 'logo' });
  // The upload saves the new logo on the server straight away; the form just shows it.
  const uploadLogo = async (file) => {
    const saved = await uploadImage(gymId, '/logo', file);
    setValue('logo', saved.logo, { shouldDirty: false });
    toast.success(t('Logo updated'));
  };
  useEffect(() => {
    apiFetch('/api/users/gym/profile')
      .then((data) => { reset({ ...data, facilities: Array.isArray(data.facilities) ? data.facilities.join(', ') : data.facilities || '', hours: typeof data.hours === 'object' ? JSON.stringify(data.hours) : data.hours || '' }); setLoaded(true); })
      .catch((e) => setError(e.message));
  }, [reset]);
  const submit = async (values) => {
    setError('');
    try {
      await apiFetch('/api/users/gym/profile', { method: 'PATCH', body: JSON.stringify({ ...values, facilities: values.facilities.split(',').map((item) => item.trim()).filter(Boolean) }) });
      toast.success(t('Gym profile saved'));
    } catch (e) { setError(e.message); toast.error(e.message); }
  };
  return (
    <div className="max-w-3xl space-y-6">
      <div><p className="text-sm text-orange-400">{t('Setup')}</p><h1 className="mt-1 text-3xl font-semibold">{t('Gym profile')}</h1><p className="mt-2 text-gray-400">{t('Keep the details your members see up to date.')}</p></div>
      <Card className="border-white/10 bg-[#151515]">
        <CardHeader><h2 className="font-medium">{t('Details')}</h2></CardHeader>
        <CardContent>
          {!loaded && !error ? (
            <div className="grid gap-5 sm:grid-cols-2" aria-hidden="true">{FIELDS.map(([name]) => <div key={name}><Skeleton className="h-3 w-24" /><Skeleton className="mt-3 h-10 w-full" /></div>)}</div>
          ) : (
            <form onSubmit={handleSubmit(submit)} className="grid gap-5 sm:grid-cols-2">
              <div className="flex items-center gap-4 sm:col-span-2">
                <div className="flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-full bg-white/5 text-xs text-gray-500">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  {logo ? <img src={logo} alt={t('Gym logo')} className="h-full w-full object-cover" /> : t('Logo')}
                </div>
                <div><ImageUploadButton label={logo ? t('Change logo') : t('Upload logo')} disabled={!gymId} onUpload={uploadLogo} /><p className="mt-1 text-xs text-gray-500">{t('Square images look best. JPG, PNG or WebP up to 8 MB.')}</p></div>
              </div>
              {FIELDS.map(([name, label]) => <label key={name} className="space-y-2 text-sm"><span>{t(label)}</span><input {...register(name)} className="w-full rounded-lg border border-white/10 bg-black px-3 py-2.5 outline-none focus:border-orange-500" />{errors[name] && <span className="text-xs text-red-300">{t(errors[name].message)}</span>}</label>)}
              <div className="flex flex-col-reverse gap-3 sm:col-span-2 sm:flex-row sm:items-center sm:justify-between"><div>{error && <span className="text-sm text-red-300">{error}</span>}</div><Button disabled={isSubmitting} className="bg-orange-500 text-black hover:bg-orange-400">{isSubmitting ? t('Saving…') : t('Save changes')}</Button></div>
            </form>
          )}
        </CardContent>
      </Card>
      {gymId && <GymPhotos gymId={gymId} />}
    </div>
  );
}

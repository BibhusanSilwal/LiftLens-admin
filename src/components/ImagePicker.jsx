'use client';

import { useRef, useState } from 'react';
import { toast } from 'sonner';
import { ImagePlus, Loader2 } from 'lucide-react';
import { Button } from './ui/Button';
import { useT } from './I18nProvider';
import { IMAGE_ACCEPT, MAX_IMAGE_BYTES } from '../app/lib/gym-api';

/** Checks a picked file before it is uploaded; returns an error message or ''. */
export function imageProblem(file, t) {
  if (!file) return '';
  if (!IMAGE_ACCEPT.split(',').includes(file.type)) return t('Upload a JPG, PNG, WebP or HEIC image.');
  if (file.size > MAX_IMAGE_BYTES) return t('Images must be 8 MB or smaller.');
  return '';
}

/**
 * A button that opens the file chooser and calls `onUpload(file)` for each picked image
 * (one at a time). Shows progress on the button itself while uploading.
 */
export function ImageUploadButton({ onUpload, multiple = false, label, disabled = false, size = 'sm', className = '' }) {
  const t = useT();
  const input = useRef(null);
  const [busy, setBusy] = useState(false);

  const pick = async (event) => {
    const files = Array.from(event.target.files || []);
    event.target.value = '';
    if (!files.length) return;
    setBusy(true);
    try {
      for (const file of files) {
        const problem = imageProblem(file, t);
        if (problem) { toast.error(`${file.name}: ${problem}`); continue; }
        try {
          await onUpload(file);
        } catch (error) {
          toast.error(error.message);
          if (error.code === 'uploads_disabled') break;
        }
      }
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <input ref={input} type="file" accept={IMAGE_ACCEPT} multiple={multiple} className="hidden" onChange={pick} />
      <Button type="button" size={size} variant="outline" disabled={disabled || busy} className={className} onClick={() => input.current?.click()}>
        {busy ? <Loader2 className="mr-1 h-4 w-4 animate-spin" /> : <ImagePlus className="mr-1 h-4 w-4" />}
        {busy ? t('Uploading…') : label || t('Upload image')}
      </Button>
    </>
  );
}

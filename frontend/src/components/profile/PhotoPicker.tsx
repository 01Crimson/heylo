import { Camera } from 'lucide-react';
import { useAction } from '@/hooks/useAction';
import { FormError } from '@/components/forms';
import { Button } from '@/components/ui';
import type { PreparedMedia } from '@/types/post';
import { preparePhoto, preparePostPhoto } from '@/utils/image';
import { Avatar } from './Avatar';

interface PhotoPickerProps {
  photo: string;
  name: string;
  onChange: (photo: string) => void;
  /** The same picture, large enough for a post. Null when the photo was removed. */
  onPicture?: (picture: PreparedMedia | null) => void;
}

export function PhotoPicker({ photo, name, onChange, onPicture }: PhotoPickerProps) {
  const { pending, error, run } = useAction();
  return (
    <div className="flex flex-col items-center gap-3">
      <label className="relative cursor-pointer rounded-full has-focus-visible:outline-2 has-focus-visible:outline-offset-4 has-focus-visible:outline-[var(--focus)]">
        <Avatar photo={photo} name={name} size={100} />
        <span className="cta absolute right-0 bottom-0 grid size-9 place-items-center rounded-full">
          <Camera size={18} aria-hidden="true" />
        </span>
        <input
          type="file"
          accept="image/*"
          className="sr-only"
          aria-label={photo ? 'Change photo' : 'Add a photo'}
          disabled={pending}
          onChange={(event) => {
            const file = event.target.files?.[0];
            event.target.value = '';
            if (file) void run(async () => {
              const [small, large] = await Promise.all([preparePhoto(file), preparePostPhoto(file)]);
              onChange(small);
              onPicture?.(large);
            });
          }}
        />
      </label>
      {photo && (
        <Button variant="plain" onClick={() => { onChange(''); onPicture?.(null); }}>
          Remove photo
        </Button>
      )}
      <FormError>{error}</FormError>
    </div>
  );
}

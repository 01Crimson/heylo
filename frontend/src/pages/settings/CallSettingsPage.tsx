import { useEffect, useState } from 'react';
import { SelectField } from '@/components/forms';
import { ListGroup, SegmentedControl, SwitchRow } from '@/components/ui';
import { PageHeader } from '@/layouts/PageHeader';
import { useDeviceSettings } from '@/stores/deviceSettings';

export default function CallSettingsPage() {
  const s = useDeviceSettings();
  const [devices, setDevices] = useState<MediaDeviceInfo[]>([]);
  useEffect(() => {
    void navigator.mediaDevices?.enumerateDevices().then(setDevices).catch(() => {});
  }, []);
  // Browsers hide device names until the camera has been allowed once.
  const list = (kind: MediaDeviceKind) =>
    devices.filter((d) => d.kind === kind && d.deviceId && d.label).map((d) => ({ value: d.deviceId, label: d.label }));

  return (
    <div className="mx-auto max-w-xl">
      <PageHeader title="Calls" back="/settings" />
      <div className="space-y-8">
        <div className="space-y-4">
          <SelectField label="Camera" placeholder="Automatic" options={list('videoinput')} value={s.cameraId} onChange={(cameraId) => s.update({ cameraId })} />
          <SelectField label="Microphone" placeholder="Automatic" options={list('audioinput')} value={s.microphoneId} onChange={(microphoneId) => s.update({ microphoneId })} />
          {list('videoinput').length === 0 && <p className="text-note text-ink-3">Turn on your camera once on Home to choose between devices.</p>}
        </div>
        <div>
          <h2 className="text-headline mb-3">Video quality</h2>
          <SegmentedControl label="Video quality" value={s.quality} options={[{ value: 'low', label: '360p' }, { value: 'standard', label: '720p' }, { value: 'high', label: '1080p' }]} onChange={(quality) => s.update({ quality })} />
          <p className="text-note mt-2 px-1 text-ink-3">Heylo lowers this by itself on a weak connection.</p>
        </div>
        <ListGroup>
          <SwitchRow label="Data saver" detail="Always use 360p" checked={s.dataSaver} onChange={(dataSaver) => s.update({ dataSaver })} />
          <SwitchRow label="Noise suppression" checked={s.noiseSuppression} onChange={(noiseSuppression) => s.update({ noiseSuppression })} />
          <SwitchRow label="Mirror my camera" detail="Only you see it mirrored" checked={s.mirror} onChange={(mirror) => s.update({ mirror })} />
        </ListGroup>
        <ListGroup title="Before a call">
          <SwitchRow label="Blur strangers’ video" detail="Until you choose to see it" checked={s.blurStrangers} onChange={(blurStrangers) => s.update({ blurStrangers })} />
          <SwitchRow label="Start with camera on" checked={s.startWithCamera} onChange={(startWithCamera) => s.update({ startWithCamera })} />
          <SwitchRow label="Start with microphone on" checked={s.startWithMicrophone} onChange={(startWithMicrophone) => s.update({ startWithMicrophone })} />
        </ListGroup>
      </div>
    </div>
  );
}

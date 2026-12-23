import type { ReactNode } from 'react';
import { Chip } from '@/components/ui';
import { countryFlag, countryName, GENDERS, STYLES } from '@/data/options';
import type { Profile } from '@/types/user';
import { Avatar } from './Avatar';

function Tags({ title, items }: { title: string; items: string[] }) {
  if (items.length === 0) return null;
  return (
    <div>
      <h3 className="mb-2 text-[0.875rem] font-medium text-ink-3">{title}</h3>
      <div className="flex flex-wrap gap-2">
        {items.map((item) => (
          <Chip key={item}>{item}</Chip>
        ))}
      </div>
    </div>
  );
}

/** A profile the way other people see it. */
export function ProfileCard({ profile, action }: { profile: Profile; action?: ReactNode }) {
  const gender = GENDERS.find((option) => option.value === profile.gender)?.label;
  const style = STYLES.find((option) => option.value === profile.style)?.label;
  return (
    <article className="glass rounded-[2rem] p-6 md:p-8">
      <div className="flex flex-col items-center text-center">
        <Avatar photo={profile.photo} name={profile.displayName} size={128} />
        <h2 className="mt-4 text-[1.625rem] font-bold tracking-[-0.02em] break-words">
          {profile.displayName}, {profile.age}
        </h2>
        <p className="text-ink-2">@{profile.username}</p>
        <p className="mt-2 text-ink-2">
          {[
            profile.country && `${countryFlag(profile.country)} ${countryName(profile.country)}`,
            gender,
          ]
            .filter(Boolean)
            .join(' · ')}
        </p>
        {profile.bio && <p className="text-body mt-4 max-w-md break-words">{profile.bio}</p>}
        {action && <div className="mt-6">{action}</div>}
      </div>
      <div className="mt-7 space-y-5">
        <Tags title="Speaks" items={profile.languages} />
        <Tags title="Interests" items={profile.interests} />
        <Tags title="Personality" items={profile.personalities} />
        <Tags title="Here to" items={profile.purposes} />
        <Tags title="In conversation" items={style ? [style] : []} />
      </div>
    </article>
  );
}

"use client";

import { PageHeader } from "@/components/common/page-header";
import { ErrorState, PageSkeleton } from "@/components/common/states";
import { useMe } from "@/lib/api/users";
import { AccountSection, LanguageSection, PasswordSection, PhotoSection, ProfileSection } from "./profile-sections";

export default function ProfilePage() {
  const me = useMe();

  return (
    <div className="mx-auto max-w-[880px]">
      <PageHeader title="Profile and settings" description="Your photo, name, daily goal, learning language and password." />
      {me.isPending ? (
        <PageSkeleton />
      ) : me.isError ? (
        <ErrorState error={me.error} onRetry={() => me.refetch()} />
      ) : (
        <div className="grid gap-6">
          <PhotoSection user={me.data} />
          <ProfileSection user={me.data} />
          <LanguageSection key={`${me.data.currentLanguageCode}-${me.data.currentLevelCode}`} user={me.data} />
          <PasswordSection />
          <AccountSection user={me.data} />
        </div>
      )}
    </div>
  );
}

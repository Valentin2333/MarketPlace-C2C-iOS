import { Banner, type BannerTone } from "@/ui";

export type FormNotice = {
  tone: BannerTone;
  message: string;
  title?: string;
  action?: { label: string; onPress: () => void };
};

export function FormBanner({ notice }: { notice: FormNotice | null }) {
  if (!notice) return null;
  return (
    <Banner
      testID="form-banner"
      tone={notice.tone}
      title={notice.title}
      message={notice.message}
      action={notice.action}
    />
  );
}

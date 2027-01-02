"use client";

import { Join, type TripInfo } from "./trip-join";
import Image from "next/image";
import { MouseEvent, useState } from "react";
import { ReportForm } from "@/components/report-form";
import { TravelPostInterestButton } from "@/components/travel-post-interest-button";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { buildLoginPath } from "@/lib/auth-flow";
import { trackAnalyticsEvent } from "@/lib/analytics";
import { formatLocaleDate, localizeRecordField, siteCopy, translateApiError } from "@/lib/i18n";

type TravelPostCardProps = {
  locale: "ar" | "fr" | "en";
  canReport?: boolean;
  isSignedIn: boolean;
  post: {
    trip?: TripInfo;
    _id: string;
    destination: string;
    city?: string;
    date: string;
    description: string;
    phoneNumber: string;
    gender?: "male" | "female" | "ذكر" | "أنثى";
    profileImage?: string;
    coverImage?: string;
    interestedCount?: number;
    isInterested?: boolean;
    userId?: {
      _id?: string;
      name?: string;
      avatar?: string;
      sellerVerificationStatus?: string;
      verified?: boolean;
    };
    profileCompleteness?: number;
    hasVerifiedAccount?: boolean;
    hasPhoneContact?: boolean;
  };
};

export function TravelPostCard({ locale, canReport = false, isSignedIn, post }: TravelPostCardProps) {
  const copy = siteCopy[locale];
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const user = post.userId;
  const normalizedPhone = typeof post.phoneNumber === "string" ? post.phoneNumber.trim() : "";
  const phoneDigits = normalizedPhone.startsWith("+")
    ? `+${normalizedPhone.slice(1).replace(/\D/g, "")}`
    : normalizedPhone.replace(/\D/g, "");
  const whatsappDigits = phoneDigits.replace(/\D/g, "");
  const formattedDate = formatLocaleDate(post.date, locale, { dateStyle: "medium" });
  const destination = localizeRecordField(
    post as Record<string, any>,
    "destination",
    locale,
    post.destination,
  );
  const city = localizeRecordField(post as Record<string, any>, "city", locale, post.city || "");
  const description = localizeRecordField(
    post as Record<string, any>,
    "description",
    locale,
    post.description,
  );
  const [authError, setAuthError] = useState("");
  const genderLabel =
    post.gender === "female" || post.gender === "أنثى"
      ? locale === "ar"
        ? "أنثى"
        : locale === "fr"
          ? "Femme"
          : "Female"
      : post.gender === "male" || post.gender === "ذكر"
        ? locale === "ar"
          ? "ذكر"
          : locale === "fr"
            ? "Homme"
            : "Male"
        : "";
  const profileImage = post.profileImage || "";
  const coverImage = post.coverImage || "/images/travel-partner.jpg";
  const [isInterested] = useState(Boolean(post.isInterested));
  const [interestedCount] = useState(Number(post.interestedCount || 0));
  const hasVerifiedAccount = Boolean(post.hasVerifiedAccount);

  function requireSignIn(event: MouseEvent<HTMLAnchorElement>) {
    if (isSignedIn) {
      return;
    }

    event.preventDefault();
    setAuthError(translateApiError("Please sign in to continue", locale));
    router.push(buildLoginPath(pathname, searchParams.toString(), locale));
  }

  return (
    <article className="trip-story">
      <div className="trip-photo">
        <Image src={coverImage} alt="" fill sizes="(max-width:760px) 100vw, 280px" className="object-cover" />
        <b>{formattedDate}</b>
      </div>
      <div className="trip-content">
        <div className="trip-row">
          {profileImage && (
            <Image src={profileImage} alt="" width={36} height={36} className="rounded-full" />
          )}
          <b>{user?.name || "Moroccan Trip"}</b>
          {hasVerifiedAccount && <span>✓</span>}
          <span>{genderLabel}</span>
        </div>
        <h2>
          {city} <span aria-hidden>{locale === "ar" ? "←" : "→"}</span> {destination}
        </h2>
        <a
          target="_blank"
          rel="noopener noreferrer"
          className="text-sm font-semibold text-forest underline"
          href={
            "https://www.google.com/maps/search/?api=1&query=" + encodeURIComponent(destination + ", Morocco")
          }
        >
          {locale === "ar"
            ? "الوجهة على الخريطة"
            : locale === "fr"
              ? "Voir la destination"
              : "View destination"}{" "}
          ↗
        </a>
        <p className="whitespace-pre-wrap break-words">{description}</p>
        {post.trip && (
          <Join trip={post.trip} lang={locale} id={post._id} date={post.date} signed={isSignedIn} />
        )}
        <div className="flex flex-wrap gap-3">
          <TravelPostInterestButton
            postId={post._id}
            initialInterested={isInterested}
            initialCount={interestedCount}
            isSignedIn={isSignedIn}
          />
          {normalizedPhone && (
            <>
              {" "}
              <a
                href={whatsappDigits ? `https://wa.me/${whatsappDigits}` : "#"}
                target="_blank"
                rel="noreferrer"
                onClick={(event) => {
                  requireSignIn(event);
                  if (whatsappDigits && isSignedIn) {
                    trackAnalyticsEvent("whatsapp_click", { surface: "travel_partner", post_id: post._id });
                  }
                }}
                aria-disabled={!whatsappDigits}
                className="inline-flex w-full items-center justify-center rounded-full bg-forest px-4 py-3 font-semibold text-white shadow-card transition hover:bg-[#14533f] disabled:opacity-60"
              >
                {locale === "ar" ? "تواصل عبر واتساب" : locale === "fr" ? "Contacter sur WhatsApp" : ""}
                {locale === "en" ? "Contact on WhatsApp" : null}
              </a>
              <a
                href={phoneDigits ? `tel:${phoneDigits}` : "#"}
                onClick={requireSignIn}
                aria-disabled={!phoneDigits}
                className="inline-flex w-full items-center justify-center rounded-full border border-ink/10 bg-white px-4 py-3 font-semibold text-ink transition hover:bg-slate-50 disabled:opacity-60 sm:col-span-2"
              >
                {locale === "ar" ? "اتصال سريع" : locale === "fr" ? "Appeler" : "Call"}
              </a>
            </>
          )}
        </div>

        {authError ? <p className="text-sm font-medium text-red-600">{authError}</p> : null}
        {canReport ? (
          <div className="flex flex-wrap gap-3">
            <ReportForm
              targetType="travel-post"
              targetId={post._id}
              title={copy.reportPost}
              compact
              locale={locale}
            />
            {user?._id ? (
              <ReportForm
                targetType="user"
                targetId={user._id}
                title={copy.reportUser}
                compact
                locale={locale}
              />
            ) : null}
          </div>
        ) : null}
      </div>
    </article>
  );
}

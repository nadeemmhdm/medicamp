import { useEffect, useState } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { Stethoscope } from 'lucide-react';
import { DEFAULT_BANNER_IMAGE } from '../data/defaults';
import { TRANSLATIONS } from '../i18n/translations';
import type { BannerConfig, Language } from '../types/medicamp';

interface CampHeroBannerProps {
  banner: BannerConfig;
  language: Language;
}

export function CampHeroBanner({ banner, language }: CampHeroBannerProps) {
  const copy = TRANSLATIONS[language];
  const shouldReduceMotion = useReducedMotion();
  const [imgSrc, setImgSrc] = useState(banner.imageUrl || DEFAULT_BANNER_IMAGE);
  const [imgFailed, setImgFailed] = useState(false);

  useEffect(() => {
    setImgSrc(banner.imageUrl || DEFAULT_BANNER_IMAGE);
    setImgFailed(false);
  }, [banner.imageUrl]);

  const title = language === 'ml' ? banner.titleMl : banner.titleEn;
  const subtitle = language === 'ml' ? banner.subtitleMl : banner.subtitleEn;
  const dateText = language === 'ml' ? banner.dateMl : banner.dateEn;
  const venueText = language === 'ml' ? banner.venueMl : banner.venueEn;
  const hoursText = language === 'ml' ? banner.hoursMl : banner.hoursEn;

  return (
    <section aria-label="Camp Registration Header" className="mx-auto max-w-4xl px-4 pt-5 sm:px-6 sm:pt-7">
      {banner.visible ? (
        <motion.div
          initial={shouldReduceMotion ? false : { opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.3, ease: [0.16, 1, 0.3, 1] }}
          className="relative overflow-hidden rounded-2xl border border-slate-200 bg-slate-900"
        >
          <div className="relative min-h-[210px] sm:min-h-[250px]">
            {!imgFailed ? (
              <img
                src={imgSrc}
                alt={title}
                referrerPolicy="no-referrer"
                onError={() => {
                  if (imgSrc !== DEFAULT_BANNER_IMAGE) {
                    setImgSrc(DEFAULT_BANNER_IMAGE);
                  } else {
                    setImgFailed(true);
                  }
                }}
                className="absolute inset-0 h-full w-full object-cover object-center"
              />
            ) : (
              <div
                aria-hidden="true"
                className="absolute inset-0 flex items-center justify-end bg-gradient-to-br from-teal-950 via-slate-900 to-slate-950 p-8"
              >
                <Stethoscope className="h-28 w-28 text-teal-500/20" />
              </div>
            )}

            <div
              aria-hidden="true"
              className="absolute inset-0 bg-gradient-to-t from-slate-950/92 via-slate-950/70 to-slate-950/35"
            />

            <div className="relative z-10 flex min-h-[210px] flex-col justify-end p-5 sm:min-h-[250px] sm:p-8">
              <p className="text-xs font-medium tracking-wide text-teal-200">
                {copy.hero.kicker}
              </p>
              <h1 className="mt-1.5 text-[clamp(1.4rem,2.8vw,2.15rem)] font-bold leading-tight tracking-tight text-white">
                {title}
              </h1>
              <p className="mt-1.5 max-w-2xl text-xs leading-relaxed text-slate-200 sm:text-sm">
                {subtitle}
              </p>
              <p className="mt-3 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs font-medium text-teal-100">
                <span>{dateText}</span>
                <span aria-hidden="true">·</span>
                <span>{venueText}</span>
                <span aria-hidden="true">·</span>
                <span className="tabular-nums">{hoursText}</span>
              </p>
            </div>
          </div>
        </motion.div>
      ) : (
        <div className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-7">
          <p className="text-xs font-semibold text-teal-700">{copy.hero.kicker}</p>
          <h1 className="mt-1.5 text-[clamp(1.4rem,2.8vw,2.15rem)] font-bold leading-tight tracking-tight text-slate-900">
            {title}
          </h1>
          <p className="mt-1.5 max-w-2xl text-xs leading-relaxed text-slate-600 sm:text-sm">
            {subtitle}
          </p>
          <p className="mt-3 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs font-medium text-slate-700">
            <span>{dateText}</span>
            <span aria-hidden="true">·</span>
            <span>{venueText}</span>
            <span aria-hidden="true">·</span>
            <span className="tabular-nums">{hoursText}</span>
          </p>
        </div>
      )}
    </section>
  );
}

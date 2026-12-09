'use client';

import { useEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, Pause, Play } from 'lucide-react';
import {audienceEvent} from './AnalyticsConsent';
import placements from '../data/homepage-ads.json';
import { useSwipeNavigation } from '../lib/client/use-swipe-navigation';

type PlacementId = keyof typeof placements;
type Ad = {
  id: string;
  imageUrl: string;
  href: string;
  alt: string;
  advertiser: string;
};

const ROTATION_INTERVAL = 6000;
const placementLabels: Record<PlacementId, string> = {
  'after-hero': 'Bandeau publicitaire 1',
  'after-feed': 'Bandeau publicitaire 2',
  'after-live': 'Bandeau publicitaire 3',
  'after-selection': 'Bandeau publicitaire 4',
  'before-newsletter': 'Bandeau publicitaire 5',
};

export default function AdvertisingCarousel({ placement, ads: suppliedAds }: { placement: PlacementId; ads?: Ad[] }) {
  const ads: Ad[] = suppliedAds ?? [];
  const [active, setActive] = useState(0);
  const [manualPause, setManualPause] = useState(false);
  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);
  const [inView, setInView] = useState(false);
  const [documentVisible, setDocumentVisible] = useState(true);
  const [reducedMotion, setReducedMotion] = useState(false);
  const sectionRef = useRef<HTMLElement>(null);
  const move = (offset: number) => setActive((currentIndex) => (currentIndex + offset + ads.length) % ads.length);

  useEffect(() => {
    const media = window.matchMedia('(prefers-reduced-motion: reduce)');
    const update = () => setReducedMotion(media.matches);
    update();
    media.addEventListener('change', update);
    return () => media.removeEventListener('change', update);
  }, []);

  useEffect(() => {
    const element = sectionRef.current;
    if (!element) return;
    if (typeof IntersectionObserver === 'undefined') {
      setInView(true);
      return;
    }
    const observer = new IntersectionObserver(([entry]) => {
      setInView(entry.isIntersecting);
    }, { threshold: 0.15 });
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    const update = () => setDocumentVisible(!document.hidden);
    update();
    document.addEventListener('visibilitychange', update);
    return () => document.removeEventListener('visibilitychange', update);
  }, []);

  useEffect(() => {
    if (ads.length < 2 || manualPause || hovered || focused || reducedMotion || !inView || !documentVisible) return;
    const timer = window.setInterval(() => {
      setActive((current) => (current + 1) % ads.length);
    }, ROTATION_INTERVAL);
    return () => window.clearInterval(timer);
  }, [ads.length, manualPause, hovered, focused, reducedMotion, inView, documentVisible]);

  const swipe = useSwipeNavigation({ onNext: () => move(1), onPrev: () => move(-1) });

  const visibleAd=ads[active]??ads[0];
  const seen=useRef('');
  useEffect(()=>{if(!inView||!documentVisible||!visibleAd?.imageUrl){seen.current='';return;}if(seen.current===visibleAd.id)return;const timer=window.setTimeout(()=>{audienceEvent('tvplus_ad_impression',{ad_slot:visibleAd.id});seen.current=visibleAd.id;},1000);return()=>window.clearTimeout(timer);},[inView,documentVisible,visibleAd?.id,visibleAd?.imageUrl]);
  if (!ads.length) return null;

  const current = ads[active] ?? ads[0];
  // Les 25 créations disposent d'un format mobile ; les visuels personnalisés restent inchangés.
  const bannerMatch = /^(?:https:\/\/tvplusv2\.vercel\.app)?(\/ads\/campagne-([1-5])-([1-5])\.svg)$/i.exec(current.imageUrl);
  const mobileUrl = bannerMatch ? `/ads/mobile/campagne-${bannerMatch[2]}-${bannerMatch[3]}.svg` : null;
  const validLink = /^https?:\/\//i.test(current.href) ? current.href : null;
  const graphic = current.imageUrl ? (
    <picture className="advertising-carousel__picture">
      {mobileUrl && <source srcSet={mobileUrl} media="(max-width: 560px)" type="image/svg+xml" />}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        className="advertising-carousel__image"
        src={current.imageUrl}
        alt={current.alt || (current.advertiser ? `Annonce de ${current.advertiser}` : 'Visuel publicitaire')}
        loading="lazy"
        decoding="async"
      />
    </picture>
  ) : (
    <div className="advertising-carousel__placeholder">
      <strong>Espace publicitaire</strong>
      <span>Emplacement {active + 1} sur {ads.length}</span>
    </div>
  );

  return (
    <section
      ref={sectionRef}
      className="advertising-carousel"
      aria-label={placementLabels[placement]}
      aria-roledescription="carrousel"
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      onFocusCapture={() => setFocused(true)}
      onBlurCapture={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setFocused(false);
      }}
    >
      <div className="advertising-carousel__heading">
        <span>Publicité</span>
        <span className="advertising-carousel__counter">{active + 1} / {ads.length}</span>
      </div>
      <div className="advertising-carousel__creative" role="group" aria-roledescription="diapositive"
        aria-label={`Publicité ${active + 1} sur ${ads.length}`} {...swipe}>
        {validLink && current.imageUrl ? (
          <a href={validLink} target="_blank" rel="noopener noreferrer sponsored" className="advertising-carousel__link" data-tvplus-ad={current.id} onClick={()=>audienceEvent('tvplus_ad_click',{ad_slot:current.id})}
            aria-label={`Voir l'annonce${current.advertiser ? ` de ${current.advertiser}` : ''} (nouvel onglet)`}>
            {graphic}
          </a>
        ) : graphic}
      </div>
      <div className="advertising-carousel__controls">
        <button type="button" className="advertising-carousel__control" onClick={() => move(-1)}
          aria-label={`Publicité précédente, ${placementLabels[placement]}`}>
          <ChevronLeft size={17} />
        </button>
        <div className="advertising-carousel__dots" role="group" aria-label="Choisir une publicité">
          {ads.map((ad, index) => (
            <button type="button" key={ad.id}
              className={`advertising-carousel__dot${active === index ? ' is-active' : ''}`}
              onClick={() => setActive(index)}
              aria-label={`Afficher la publicité ${index + 1}`}
              aria-pressed={active === index}
            />
          ))}
        </div>
        <button type="button" className="advertising-carousel__control" onClick={() => move(1)}
          aria-label={`Publicité suivante, ${placementLabels[placement]}`}>
          <ChevronRight size={17} />
        </button>
        <button type="button" className="advertising-carousel__control advertising-carousel__pause"
          onClick={() => setManualPause((value) => !value)}
          aria-label={manualPause ? 'Reprendre le défilement automatique' : 'Mettre le défilement automatique en pause'}
          aria-pressed={manualPause}>
          {manualPause ? <Play size={15} /> : <Pause size={15} />}
        </button>
      </div>
    </section>
  );
}

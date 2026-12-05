import Link from 'next/link';
import { ArrowRight, PlayCircle, Headphones, Quote } from 'lucide-react';

export type StripItem = {
  id: string;
  title: string;
  image?: string;
  href: string;
  meta?: string;
  source?: string;
  deadLink?: boolean;
};

export default function HomeMediaStrip({
  id,
  title,
  href,
  items,
  vertical = false,
  red = false,
  audio = false,
  showCovers = false,
  emptyMessage,
}: {
  id?: string;
  title: string;
  href: string;
  items: StripItem[];
  vertical?: boolean;
  red?: boolean;
  audio?: boolean;
  showCovers?: boolean;
  emptyMessage?: string;
}) {
  if (!items.length && !emptyMessage) return null;
  const Icon = red ? Quote : audio ? Headphones : PlayCircle;

  return (
    <section id={id} className={'tvplus-media-strip' + (red ? ' is-red' : '') + (showCovers ? ' is-show-covers' : '')} aria-label={title}>
      <header>
        <h2>{title}</h2>
        <Link href={href} aria-label={'Tout voir · ' + title}>Tout voir <ArrowRight size={16} /></Link>
      </header>
      {items.length ? (
        <div className={'tvplus-media-track' + (vertical ? ' is-vertical' : audio ? ' is-audio' : '')} tabIndex={0} role="region" aria-label={'Défiler : ' + title}>
          {items.map(item => {
            const content = (
              <>
                <span className="tvplus-media-thumb">
                  {item.image && <img src={item.image} alt="" loading="lazy" decoding="async" />}
                  {!showCovers && <Icon size={32} aria-hidden="true" />}
                </span>
                <strong>{item.title}</strong>
                {item.meta && <small>{item.meta}</small>}
              </>
            );
            return item.deadLink ? (
              <span key={item.id} className="tvplus-media-tile is-dead" aria-label={item.title + ' (lien indisponible)'}>{content}</span>
            ) : (
              <Link key={item.id} href={item.href} prefetch={false} className="tvplus-media-tile">{content}</Link>
            );
          })}
        </div>
      ) : (
        <p className="empty-state">{emptyMessage}</p>
      )}
    </section>
  );
}

import { UserRound } from 'lucide-react';
import Breadcrumb from '../Breadcrumb';
import LegacyCoverImage from '../LegacyCoverImage';
import ShareButtons from '../ShareButtons';
import StoryCard from '../StoryCard';
import ArticleReadCounter from './ArticleReadCounter';
import ReplayEmbed from '../video/ReplayEmbed';
import {parseVideoUrl} from '../../lib/video/providers';
import type { PublicArticle } from '../../lib/db/repository';
import type { Story } from '../../lib/data';
import { categoryHref } from '../../lib/categories';

export default function ArticleView({
  story,
  related,
  shortUrl,
  initialReadCount=0,
}: {
  story: PublicArticle;
  related: Story[];
  shortUrl: string;
  initialReadCount?:number;
}) {
  const categoryPath = categoryHref(story.category);
  const author = story.author?.trim() || 'La rédaction TV+ Afrique';

  let imageUrl:string|undefined;
  try{const u=new URL(story.image,shortUrl);if(story.image&&/^https?:$/.test(u.protocol))imageUrl=u.href;}catch{/* invalid legacy image */}
  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'NewsArticle',
    headline: story.title,
    description: story.chapter || story.summary,
    image: imageUrl?[imageUrl]:[],
    datePublished: story.publishedAt ?? undefined,
    dateModified: story.updatedAt ?? story.publishedAt ?? undefined,
    author: { '@type': /rédaction|redaction|^tv\s*\+?\s*(plus)?\s*afrique$/i.test(author)?'Organization':'Person', name: author },
    publisher: {
      '@type': 'NewsMediaOrganization', '@id':new URL('/#publisher',shortUrl).href,name: 'TV+ Afrique',url:new URL('/',shortUrl).href,
      logo: { '@type': 'ImageObject', url: new URL('/logo.png', shortUrl).toString() },
    },
    inLanguage: 'fr-GA',
    isAccessibleForFree: true,
    keywords: (story.tags ?? []).join(', '),
    mainEntityOfPage: {'@type':'WebPage','@id':shortUrl},
    url: shortUrl,
    articleSection: story.category,
  };

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, '\\u003c') }} />
      <main className="shell">
        <div className="page-head">
          <Breadcrumb items={[{ label: 'Accueil', href: '/' }, { label: story.category, href: categoryPath }]} />
        </div>

        <div className="article-layout">
          <article className="article-main">
            <header className="article-heading">
              <h1>{story.title}</h1>
              <div className="article-meta">
                {story.time && <time dateTime={story.publishedAt}>{story.time}</time>}
                {story.readingTime && <span>{story.readingTime} min de lecture</span>}
                <ArticleReadCounter key={story.slug} shortCode={story.shortId} initial={story.reads ?? initialReadCount} />
              </div>
            </header>

            {story.image && (
              <figure className="article-cover">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <LegacyCoverImage src={story.image} backup={story.imageBackup} imageWidth={1080} alt={story.coverAlt || story.title} decoding="async" fetchPriority="high" />
                {(story.coverCaption || story.coverCredit) && (
                  <figcaption>{[story.coverCaption, story.coverCredit].filter(Boolean).join(' · ')}</figcaption>
                )}
              </figure>
            )}

            {story.videoUrl&&parseVideoUrl(story.videoUrl)&&!story.contentHtml?.includes('class="article-video"')&&<ReplayEmbed title={story.title} url={story.videoUrl} thumbnail={story.image}/>}
            <div className="article-body">
              {story.contentHtml ? (
                <div dangerouslySetInnerHTML={{ __html: story.contentHtml }} />
              ) : (
                story.body?.split(/\r?\n+/).filter(Boolean).map((paragraph, index) => <p key={index}>{paragraph}</p>)
              )}
            </div>
            <footer className="article-signature">
              <div className="article-byline">
                <span className="article-byline-icon"><UserRound size={20} aria-hidden="true" /></span>
                <div>
                  <span className="article-byline-label">Écrit par</span>
                  <strong>{author}</strong>
                </div>
              </div>
              <ShareButtons key={shortUrl} url={shortUrl} title={story.title} />
            </footer>
          </article>

          {related.length > 0 && (
            <aside className="article-rail" aria-labelledby="related-articles-title">
              <h2 id="related-articles-title" className="article-rail-title">À lire aussi</h2>
              {related.map((item) => <StoryCard key={item.slug} story={item} variant="rail" />)}
            </aside>
          )}
        </div>
      </main>
    </>
  );
}

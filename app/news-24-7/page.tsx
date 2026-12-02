import AlertBar from '../../components/AlertBar';
import NewsTicker from '../../components/NewsTicker';
import Breadcrumb from '../../components/Breadcrumb';
import FilActuFeed from '../../components/FilActuFeed';
import { getFilActu, getCategories, listArticles } from '../../lib/db/repository';
import { getNewsFeed } from '../../lib/rss/news';

export const revalidate = 60;

export default async function FilInfoPage() {
  const results = await Promise.allSettled([
    listArticles({ pageSize: 30 }), getNewsFeed(20), getCategories(),
  ]);
  // results[0]=listArticles → articles, results[1]=getNewsFeed → wire RSS, results[2]=getCategories
  const allArticles = results[0].status === 'fulfilled' ? (results[0].value.items ?? []) : [];
  const wireItems = results[1].status === 'fulfilled' ? (results[1].value.items ?? []) : [];
  const categoriesData = results[2].status === 'fulfilled' ? (results[2].value.data ?? []) : [];
  const alert = allArticles.find((story) => story.kind === 'alert');
  const slugs = new Set(allArticles.map((s) => s.slug ?? s.shortId ?? ''));
  // extra: 10 articles supplémentaires non présents dans le fil RSS
  const extra = allArticles
    .filter((s) => !slugs.has(s.slug ?? ''))
    .slice(0, 10)
    .map((s) => ({
      time: s.time,
      category: s.category,
      title: s.title,
      summary: s.summary,
      slug: s.slug,
      shortId: s.shortId,
      image: s.image,
    }));

  return (
    <main className="shell listing-page">
      <Breadcrumb items={[{ label: 'Accueil', href: '/' }, { label: 'Alerte Info' }]} />
      {alert && <AlertBar title={alert.title} href={alert.shortId ? `/a/${alert.shortId}` : `/article/${alert.slug}`} time={alert.time} />}
      <h1 className="page-title">Alerte Info</h1>
      <p className="page-intro">
        Toute l’actualité du Gabon et du monde, minute par minute. Le flux de veille externe est distinct des articles de la rédaction TV+ Afrique.
      </p>
      <NewsTicker items={wireItems.map((f) => ({id: f.id, time: f.time, title: f.title}))} limit={20}/>
      <div className="section-head has-rule">
        <h2>Le fil de la rédaction</h2>
      </div>
      <FilActuFeed items={[...allArticles, ...extra]} categories={categoriesData} />
    </main>
  );
}

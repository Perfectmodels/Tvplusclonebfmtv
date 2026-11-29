import Breadcrumb from '../../components/Breadcrumb';
import SearchClient from '../../components/SearchClient';

export const metadata={title:'Recherche — TV+ Afrique',robots:{index:false,follow:true}};
export default async function SearchPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string }>;
}) {
  const { q } = await searchParams;

  return (
    <main className="shell listing-page">
      <Breadcrumb items={[{ label: 'Accueil', href: '/' }, { label: 'Recherche' }]} />
      <h1 className="page-title">Recherche</h1>
      <p className="page-intro">
        Cherchez parmi les articles publiés sur TV+ Afrique.
      </p>
      <p><a href="/recherche?assistant=1">Demander à TV+Assistant de trouver un article</a></p>
      <SearchClient initialQuery={q ?? ''} />
    </main>
  );
}

import Link from 'next/link';
import { ArrowRight, Radio, Tv } from 'lucide-react';

export default function HomePremiumCard(){
 return <section className="tvplus-home-premium" aria-labelledby="home-premium-title">
  <div className="tvplus-home-premium-top"><span><Tv size={18} aria-hidden="true"/> TV+ AFRIQUE</span><span className="tvplus-home-premium-tag">Accès libre</span></div>
  <div className="tvplus-home-premium-visual" aria-hidden="true"><Radio size={40}/><span>DIRECT</span></div>
  <h2 id="home-premium-title">Retrouvez TV+ Afrique en direct</h2>
  <p>Suivez les émissions et l’actualité de la chaîne sans inscription.</p>
  <Link href="/direct" className="tvplus-home-premium-link">Regarder le direct <ArrowRight size={18} aria-hidden="true"/></Link>
 </section>;
}

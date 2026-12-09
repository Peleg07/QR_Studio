import { notFound } from 'next/navigation';
import { LocaleProvider } from '@/components/locale';

export function generateStaticParams(){return [{locale:'en'},{locale:'he'}];}
export default async function LocaleLayout({children,params}:{children:React.ReactNode;params:Promise<{locale:string}>}) {
  const {locale}=await params;
  if(locale!=='en'&&locale!=='he') notFound();
  return <LocaleProvider locale={locale}>{children}</LocaleProvider>;
}

import { notFound } from 'next/navigation';
import { LocaleProvider } from '@/components/locale';

export function generateStaticParams(){return [{locale:'en'}];}
export default async function LocaleLayout({children,params}:{children:React.ReactNode;params:Promise<{locale:string}>}) {
  const {locale}=await params;
  if(locale!=='en') notFound();
  return <LocaleProvider>{children}</LocaleProvider>;
}

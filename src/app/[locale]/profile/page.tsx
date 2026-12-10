import Link from 'next/link';
import { activeUser } from '@/lib/supabase/server';
import { ProfileDesigns, type CloudDesign } from './profile-designs';

export default async function ProfilePage() {
  const auth=await activeUser();
  if (!auth.user || !auth.client) return <main className="shell profile-page"><h1>Profile</h1><p>{auth.reason}</p><Link className="button" href="/en/auth">Sign in</Link></main>;
  const {data,error}=await auth.client.from('qr_codes').select('id,name,qr_type,content_data,design_config,created_at').eq('user_id',auth.user.id).order('created_at',{ascending:false}).limit(100);
  return <main className="shell profile-page"><span className="eyebrow">Your account</span><h1>Profile</h1><p className="profile-email">{auth.user.email}</p><div className="profile-heading"><div><h2>Saved QR codes</h2><p>Designs saved to your account are available across devices. Hosted image and document files expire after 30 days.</p></div><Link className="button" href="/en/studio">Create QR</Link></div>{error?<p role="alert">Unable to load saved QR codes.</p>:<ProfileDesigns initialDesigns={(data??[]) as CloudDesign[]}/>}</main>;
}

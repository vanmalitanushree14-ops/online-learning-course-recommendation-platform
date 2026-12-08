import './globals.css';
import type { Metadata } from 'next';
export const metadata: Metadata = { title: 'LearnSphere | Online Learning', description: 'Learn new skills with personalized course recommendations.' };
export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="en"><body>{children}</body></html>;
}

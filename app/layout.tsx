import type { Metadata, Viewport } from 'next';
import '../src/index.css';
import '../src/cascade.css';

export const metadata: Metadata = {
  title: 'Tiger Spin | Arcade',
  description: 'Tiger Spin arcade and free practice games.',
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
  themeColor: '#650b17',
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}

import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import './globals.css';

const title = 'GiftSleuth — Christmas gift ideas';
const description = 'Find three thoughtful Christmas gift ideas based on what they love and what you can spend.';
// Social crawlers need an absolute URL; without a build-time URL (e.g. the
// Vercel mirror) fall back to the canonical Azure host instead of a relative path.
const image = new URL('/og.png', process.env.URL || 'https://giftsleuth-pintu.azurewebsites.net').href;

export const metadata: Metadata = {
  title,
  description,
  applicationName: 'GiftSleuth',
  icons: { icon: '/gift-mark.svg' },
  twitter: { card: 'summary_large_image', title, description },
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <head>
        <meta property="og:type" content="website" />
        <meta property="og:site_name" content="GiftSleuth" />
        <meta property="og:title" content={title} />
        <meta property="og:description" content={description} />
        <meta property="og:image" content={image} />
        <meta property="og:image:width" content="1200" />
        <meta property="og:image:height" content="630" />
        <meta property="og:image:alt" content="GiftSleuth Christmas gift finder, with a red and gold wrapped present" />
        <meta name="twitter:image" content={image} />
      </head>
      <body>
        {children}
        <script src="https://app.merryshipmas.com/u.js" data-project="giftsleuth-afd339" async />
      </body>
    </html>
  );
}

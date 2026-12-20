import { RootProvider } from 'fumadocs-ui/provider/next';
import type { Metadata } from 'next';
import { Bricolage_Grotesque, Inter, JetBrains_Mono } from 'next/font/google';
import Script from 'next/script';
import { BackToTop } from '@/components/back-to-top';
import { appDescription, appName, siteUrl } from '@/lib/shared';
import './global.css';
import { StaticSearchDialog } from '@/components/search-dialog';

const inter = Inter({ subsets: ['latin'], variable: '--font-inter' });
const bricolage = Bricolage_Grotesque({ subsets: ['latin'], variable: '--font-bricolage' });
const jetbrains = JetBrains_Mono({ subsets: ['latin'], variable: '--font-jetbrains' });

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: {
    default: `${appName}: a fast, self-hosted code forge`,
    template: `%s | ${appName}`,
  },
  description: appDescription,
  icons: {
    icon: [
      { url: '/favicon-light.ico', media: '(prefers-color-scheme: light)' },
      { url: '/favicon-dark.ico', media: '(prefers-color-scheme: dark)' },
    ],
    apple: '/apple-touch-icon.png',
  },
  openGraph: {
    siteName: appName,
    images: '/social-preview.png',
  },
  twitter: { card: 'summary_large_image' },
};

export default function Layout({ children }: LayoutProps<'/'>) {
  return (
    <html
      lang="en"
      className={`${inter.variable} ${bricolage.variable} ${jetbrains.variable} font-sans`}
      data-scroll-behavior="smooth"
      suppressHydrationWarning
    >
      <body className="flex flex-col min-h-screen">
        <RootProvider search={{ SearchDialog: StaticSearchDialog }}>{children}</RootProvider>
        <BackToTop />
      </body>
      {/* umami analytics, only in the built site so local dev does not count as visits */}
      {process.env.NODE_ENV === 'production' && (
        <Script src="https://analytics.d3vyce.fr/script.js" data-website-id="ce8f73a0-0e89-48cd-9dcc-b2b5c7debb30" />
      )}
    </html>
  );
}

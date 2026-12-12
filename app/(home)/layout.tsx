import { HomeLayout } from 'fumadocs-ui/layouts/home';
import Link from 'next/link';
import { Logo } from '@/components/logo';
import { baseOptions } from '@/lib/layout.shared';
import { apiRoute, blogRoute, docsRoute, productRepoUrl, quickStartUrl } from '@/lib/shared';

export default function Layout({ children }: LayoutProps<'/'>) {
  return (
    <HomeLayout {...baseOptions()}>
      {children}
      <Footer />
    </HomeLayout>
  );
}

const columns = [
  {
    title: 'Product',
    links: [
      ['Highlights', '/#highlights'],
      ['Documentation', docsRoute],
      ['Quick start', quickStartUrl],
      ['Roadmap', '/roadmap'],
      ['Changelog', '/changelog'],
      ['Blog', blogRoute],
      ['API reference', apiRoute],
    ],
  },
  {
    title: 'Project',
    links: [
      ['GitHub', productRepoUrl],
      ['Releases', `${productRepoUrl}/releases`],
      ['Contributing', `${productRepoUrl}/blob/main/CONTRIBUTING.md`],
    ],
  },
  {
    title: 'Security',
    links: [
      ['Security policy', `${productRepoUrl}/blob/main/SECURITY.md`],
      ['Verifying a release', `${productRepoUrl}/blob/main/SECURITY.md#verifying-a-release`],
    ],
  },
];

function Footer() {
  return (
    <footer className="mt-auto border-t border-fd-border">
      <div className="mx-auto grid w-full max-w-(--fd-layout-width) gap-10 px-4 py-12 md:grid-cols-5">
        <div className="md:col-span-2">
          <Logo />
          <p className="mt-3 max-w-xs text-sm text-fd-muted-foreground">
            A fast, self-hosted code forge written in Rust. MIT licensed.
          </p>
        </div>
        {columns.map((col) => (
          <div key={col.title}>
            <p className="mb-3 text-sm font-semibold">{col.title}</p>
            <ul className="space-y-2 text-sm text-fd-muted-foreground">
              {col.links.map(([label, href]) => (
                <li key={label}>
                  <Link href={href} className="hover:text-fd-foreground">
                    {label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
      <div className="mx-auto w-full max-w-(--fd-layout-width) border-t border-fd-border px-4 py-6 text-xs text-fd-muted-foreground">
        GitLab is a trademark of GitLab Inc.; Forgust is not affiliated with GitLab.
      </div>
    </footer>
  );
}

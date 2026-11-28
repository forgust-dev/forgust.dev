import { Card, Cards } from 'fumadocs-ui/components/card';
import { icons } from 'lucide-react';
import { apiSections } from '@/lib/api-catalog';
import { apiRoute } from '@/lib/shared';
import { apiDir, getApiGroupOperations, source } from '@/lib/source';

/** The groups of the API reference by section, as in its sidebar: for its overview page. */
export function ApiSections() {
  return apiSections.map((section) => {
    const groups = section.groups
      .map((group) => {
        const page = source.getPage([apiDir, group.name]);

        return { ...group, url: page?.url ?? apiRoute, count: getApiGroupOperations(page).length };
      })
      .filter((group) => group.count > 0);
    if (groups.length === 0) return null;

    return (
      <section key={section.title ?? ''} className="not-prose mt-8 first:mt-6">
        {section.title && (
          <h3 className="mb-3 font-mono text-xs font-medium tracking-wider text-fd-muted-foreground uppercase">
            {section.title}
          </h3>
        )}
        <Cards>
          {groups.map((group) => {
            const Icon = icons[group.icon as keyof typeof icons];

            return (
              <Card
                key={group.name}
                href={group.url}
                icon={Icon && <Icon />}
                title={group.title}
                description={group.description}
              >
                <span className="mt-2 block font-mono text-xs">
                  {group.count} {group.count === 1 ? 'operation' : 'operations'}
                </span>
              </Card>
            );
          })}
        </Cards>
      </section>
    );
  });
}

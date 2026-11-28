import { createFromSource } from 'fumadocs-core/search/server';
import { source } from '@/lib/source';

// the site is static: the search index is one file, searched in the browser
export const revalidate = false;
export const { staticGET: GET } = createFromSource(source);

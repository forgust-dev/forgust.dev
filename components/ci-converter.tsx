'use client';
import dynamic from 'next/dynamic';

const Panel = dynamic(() => import('@/components/ci-converter-panel').then((m) => m.CiConverterPanel), {
  loading: () => <div className="not-prose my-6 h-[40rem] animate-pulse rounded-xl border bg-fd-card" />,
});

/** The converter, with its YAML reader, is loaded on its own page only: every page of the docs knows this component. */
export function CiConverter() {
  return <Panel />;
}

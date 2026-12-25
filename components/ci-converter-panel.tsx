'use client';
import { DynamicCodeBlock } from 'fumadocs-ui/components/dynamic-codeblock';
import { CircleAlert, Download, Info } from 'lucide-react';
import { type ReactNode, useDeferredValue, useEffect, useId, useMemo, useState } from 'react';
import { type Conversion, ConvertError, convert, detectSource, type Note, type Source } from '@/lib/ci-convert';
import { cn } from '@/lib/cn';

const sources: Record<Source, { label: string; file: string; example: string }> = {
  github: {
    label: 'GitHub Actions',
    file: '.github/workflows/ci.yml',
    example: `name: CI
on:
  push:
    branches: [main]
  pull_request:

jobs:
  test:
    runs-on: ubuntu-latest
    strategy:
      matrix:
        node: [22, 24]
    services:
      postgres:
        image: postgres:17
        env:
          POSTGRES_PASSWORD: postgres
        ports: ['5432:5432']
        options: --health-cmd pg_isready --health-interval 10s
    env:
      DATABASE_URL: postgres://postgres:postgres@localhost:5432/postgres
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with:
          node-version: \${{ matrix.node }}
      - run: npm ci
      - run: npm test

  # only what was merged
  deploy:
    needs: test
    if: github.event_name == 'push'
    runs-on: ubuntu-latest
    environment: production
    steps:
      - uses: actions/checkout@v4
      - run: ./deploy.sh
        env:
          TOKEN: \${{ secrets.DEPLOY_TOKEN }}
`,
  },
  gitlab: {
    label: 'GitLab CI',
    file: '.gitlab-ci.yml',
    example: `stages: [build, test, deploy]

default:
  image: node:24
  cache:
    key:
      files: [package-lock.json]
    paths: [.npm/]
  before_script:
    - npm ci --cache .npm

build:
  stage: build
  script: npm run build
  artifacts:
    paths: [dist/]
    expire_in: 1 week

test:
  stage: test
  services:
    - name: postgres:17
      alias: db
  variables:
    POSTGRES_PASSWORD: postgres
    DATABASE_URL: postgres://postgres:postgres@db/postgres
  script:
    - npm test
  artifacts:
    reports:
      junit: junit.xml

deploy:
  stage: deploy
  script: ./deploy.sh
  environment: production
  rules:
    - if: $CI_COMMIT_BRANCH == $CI_DEFAULT_BRANCH
      when: manual
`,
  },
};

type Result = { conversion: Conversion; error?: undefined } | { conversion?: undefined; error: string };

function run(from: Source, text: string, defaultBranch: string): Result {
  try {
    return { conversion: convert(from, text, { defaultBranch }) };
  } catch (error) {
    if (error instanceof ConvertError) return { error: error.message };
    console.error(error);

    return { error: 'The converter failed on this file. Please open an issue with the part that breaks it.' };
  }
}

/** A GitHub or GitLab CI file on one side, the Forgust workflow on the other, and what is left to do under them. */
export function CiConverterPanel() {
  const id = useId();
  const [from, setFrom] = useState<Source>('github');
  const [text, setText] = useState(sources.github.example);
  const [branch, setBranch] = useState('main');
  const late = useDeferredValue(text);
  const { conversion, error } = useMemo(() => run(from, late, branch.trim() || 'main'), [from, late, branch]);

  // `?from=gitlab`: read once the page is up, its HTML being the same for all
  useEffect(() => {
    if (new URLSearchParams(window.location.search).get('from') !== 'gitlab') return;
    setFrom('gitlab');
    setText(sources.gitlab.example);
  }, []);

  function choose(source: Source) {
    // what was pasted stays: only an example gives way to the other
    if (!text.trim() || text === sources[from].example) setText(sources[source].example);
    setFrom(source);
  }

  function edit(value: string) {
    setText(value);
    const found = detectSource(value);
    if (found) setFrom(found);
  }

  function download({ file, yaml }: Conversion) {
    const url = URL.createObjectURL(new Blob([yaml], { type: 'text/yaml' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = file;
    link.click();
    URL.revokeObjectURL(url);
  }

  const notes = conversion?.notes ?? [];

  return (
    <div className="not-prose my-6 flex flex-col gap-4">
      <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
        <fieldset className="flex gap-1 rounded-lg border bg-fd-muted p-1">
          <legend className="sr-only">Convert from</legend>
          {(Object.keys(sources) as Source[]).map((source) => (
            <button
              key={source}
              type="button"
              aria-pressed={from === source}
              onClick={() => choose(source)}
              className={cn(
                'rounded-md px-3 py-1 text-sm font-medium transition-colors',
                from === source
                  ? 'bg-fd-background text-fd-foreground shadow-sm'
                  : 'text-fd-muted-foreground hover:text-fd-foreground',
              )}
            >
              {sources[source].label}
            </button>
          ))}
        </fieldset>
        <label className="flex items-center gap-2 text-sm text-fd-muted-foreground">
          Default branch
          <input
            value={branch}
            onChange={(e) => setBranch(e.target.value)}
            spellCheck={false}
            className="w-28 rounded-md border bg-fd-background px-2 py-1 font-mono text-xs text-fd-foreground"
          />
        </label>
      </div>

      <div className="grid gap-4 xl:grid-cols-2">
        <section className="flex min-w-0 flex-col overflow-hidden rounded-xl border bg-fd-card">
          <Header file={sources[from].file}>
            <button type="button" onClick={() => setText('')} className={action}>
              Clear
            </button>
          </Header>
          <label htmlFor={`${id}-source`} className="sr-only">
            The {sources[from].label} file
          </label>
          <textarea
            id={`${id}-source`}
            value={text}
            onChange={(e) => edit(e.target.value)}
            placeholder={`Paste your ${sources[from].file} here`}
            spellCheck={false}
            autoCapitalize="off"
            autoCorrect="off"
            wrap="off"
            className="h-80 resize-none bg-transparent px-4 py-3.5 font-mono text-[0.8125rem] leading-[1.42857] outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-fd-ring xl:h-[34rem]"
          />
        </section>

        <section
          className="flex min-w-0 flex-col overflow-hidden rounded-xl border bg-fd-card"
          aria-label="Forgust workflow"
        >
          <Header file={`.forgust/workflows/${conversion?.file ?? 'ci.yml'}`}>
            {conversion && (
              <button type="button" onClick={() => download(conversion)} className={action}>
                <Download className="size-3.5" aria-hidden /> Download
              </button>
            )}
          </Header>
          {conversion ? (
            <DynamicCodeBlock
              lang="yaml"
              code={conversion.yaml.trimEnd()}
              codeblock={{
                className: 'my-0 flex-1 rounded-none border-0 bg-transparent shadow-none',
                viewportProps: { className: 'h-80 max-h-none xl:h-[34rem]' },
              }}
            />
          ) : (
            <p className="p-4 text-sm text-fd-muted-foreground" role="status">
              {late.trim() ? error : 'The workflow shows here.'}
            </p>
          )}
        </section>
      </div>

      {notes.length > 0 && (
        <div className="grid gap-4">
          <Notes level="todo" title="To do by hand" notes={notes.filter((n) => n.level === 'todo')} />
          <Notes level="info" title="Written another way" notes={notes.filter((n) => n.level === 'info')} />
        </div>
      )}
    </div>
  );
}

const action =
  'inline-flex items-center gap-1.5 rounded-md px-2 py-1 text-xs font-medium text-fd-muted-foreground transition-colors hover:bg-fd-accent hover:text-fd-accent-foreground';

function Header({ file, children }: { file: string; children: ReactNode }) {
  return (
    <div className="flex h-11 items-center justify-between gap-2 border-b px-4">
      <span className="truncate font-mono text-xs text-fd-muted-foreground">{file}</span>
      <span className="flex shrink-0 gap-1">{children}</span>
    </div>
  );
}

function Notes({ level, title, notes }: { level: Note['level']; title: string; notes: Note[] }) {
  if (notes.length === 0) return null;
  const Icon = level === 'todo' ? CircleAlert : Info;

  return (
    <section className={cn('rounded-xl border p-4', level === 'todo' ? 'border-brand/40 bg-brand-soft' : 'bg-fd-card')}>
      <p className="flex items-center gap-2 text-sm font-semibold">
        <Icon className={cn('size-4', level === 'todo' ? 'text-brand-ink' : 'text-fd-muted-foreground')} aria-hidden />
        {title} <span className="font-normal text-fd-muted-foreground">{notes.length}</span>
      </p>
      <ul className="mt-3 grid gap-3 text-sm">
        {notes.map((note) => (
          <li key={`${note.at} ${note.message}`} className="min-w-0 break-words">
            <span className="block font-mono text-xs text-fd-muted-foreground">{note.at}</span>
            <Text>{note.message}</Text>
          </li>
        ))}
      </ul>
    </section>
  );
}

/** A note's message: `code` and **what a page of Forgust is called**. */
function Text({ children }: { children: string }) {
  let at = 0;

  return children.split(/(`[^`]+`|\*\*[^*]+\*\*)/).map((part) => {
    const key = at;
    at += part.length;
    if (part.startsWith('`')) {
      return (
        <code key={key} className="rounded border bg-fd-muted px-1 py-0.5 font-mono text-xs">
          {part.slice(1, -1)}
        </code>
      );
    }

    return part.startsWith('**') ? <strong key={key}>{part.slice(2, -2)}</strong> : part;
  });
}

/**
 * The small repository assay's own tests write and map (`crates/forgust-assay/tests/map.rs`): a Cargo
 * workspace, an npm one, a schema, two images, compose services, a GitLab CI, CODEOWNERS and an assay.toml.
 * Its files, and the map the tests expect of it: what the post on the Smart View draws.
 */

export type BlockKind = 'rust' | 'node' | 'migrations' | 'docker' | 'service' | 'ci' | 'docs';

/** Every file, in the order git lists them: whether assay reads its text, or why it is left out. */
export const demoFiles: { path: string; read?: boolean; leftOut?: string }[] = [
  { path: '.gitlab-ci.yml', read: true },
  { path: 'CODEOWNERS', read: true },
  { path: 'Cargo.toml', read: true },
  { path: 'Dockerfile', read: true },
  { path: 'Dockerfile.dockerignore' },
  { path: 'README.md' },
  { path: 'assay.toml', read: true },
  { path: 'compose.yml', read: true },
  { path: 'crates/api/Cargo.toml', read: true },
  { path: 'crates/api/src/main.rs' },
  { path: 'crates/core/Cargo.toml', read: true },
  { path: 'crates/core/migrations/0001_init.sql' },
  { path: 'crates/core/src/lib.rs' },
  { path: 'crates/core/tests/fixtures/sample/Cargo.toml', leftOut: 'fixtures' },
  { path: 'crates/test-kit/Cargo.toml', read: true },
  { path: 'crates/test-kit/src/lib.rs' },
  { path: 'docs/index.md' },
  { path: 'package.json', read: true },
  { path: 'packages/ui/index.js' },
  { path: 'packages/ui/package.json', read: true },
  { path: 'web/Dockerfile', read: true },
  { path: 'web/package.json', read: true },
  { path: 'web/src/main.tsx' },
  { path: 'web/tools/gen/package.json', read: true },
];

export type DemoBlock = {
  id: string;
  kind: BlockKind;
  role?: string;
  /** As the Smart View titles it: its name, or its id when the name is only its path. */
  title: string;
  /** Under the title: its first root, or a service's image or compose file. */
  place: string;
  roots: string[];
};

/** The blocks, in the order assay gives them: packages first, then what runs them. */
export const demoBlocks: DemoBlock[] = [
  { id: 'api', kind: 'rust', role: 'api', title: 'api', place: 'crates/api', roots: ['crates/api'] },
  { id: 'core', kind: 'rust', role: 'library', title: 'core', place: 'crates/core', roots: ['crates/core'] },
  {
    id: 'test-kit',
    kind: 'rust',
    role: 'library',
    title: 'test-kit',
    place: 'crates/test-kit',
    roots: ['crates/test-kit'],
  },
  { id: 'demo-ui', kind: 'node', role: 'library', title: '@demo/ui', place: 'packages/ui', roots: ['packages/ui'] },
  // renamed by assay.toml
  { id: 'web', kind: 'node', role: 'web', title: 'Front', place: 'web', roots: ['web'] },
  {
    id: 'core-migrations',
    kind: 'migrations',
    role: 'database',
    title: 'core-migrations',
    place: 'crates/core/migrations',
    roots: ['crates/core/migrations'],
  },
  {
    id: 'image',
    kind: 'docker',
    title: 'image',
    place: 'Dockerfile +1',
    roots: ['Dockerfile', 'Dockerfile.dockerignore'],
  },
  { id: 'image-web', kind: 'docker', title: 'image-web', place: 'web/Dockerfile', roots: ['web/Dockerfile'] },
  { id: 'api-service', kind: 'service', title: 'api', place: 'compose.yml', roots: [] },
  { id: 'db', kind: 'service', role: 'database', title: 'db', place: 'postgres:17', roots: [] },
  { id: 'web-service', kind: 'service', title: 'web', place: 'compose.yml', roots: [] },
  { id: 'ci', kind: 'ci', title: 'CI', place: '.gitlab-ci.yml', roots: ['.gitlab-ci.yml'] },
  { id: 'docs', kind: 'docs', title: 'Docs', place: 'docs', roots: ['docs'] },
];

export type DemoLink = {
  from: string;
  to: string;
  kind: 'uses' | 'builds' | 'runs' | 'depends_on' | 'connects' | 'calls' | 'holds';
  /** A guess: drawn dashed. */
  inferred?: boolean;
};

/**
 * The links, and the schema its crate holds (`holds`: the Smart View draws a block inside another when no link
 * joins them already).
 */
export const demoLinks: DemoLink[] = [
  { from: 'api', to: 'core', kind: 'uses' },
  { from: 'api-service', to: 'db', kind: 'depends_on' },
  { from: 'api-service', to: 'image', kind: 'runs' },
  { from: 'image', to: 'api', kind: 'builds' },
  { from: 'image-web', to: 'web', kind: 'builds' },
  { from: 'web', to: 'api', kind: 'calls' },
  { from: 'web', to: 'demo-ui', kind: 'uses' },
  { from: 'web-service', to: 'api-service', kind: 'connects', inferred: true },
  { from: 'web-service', to: 'image-web', kind: 'runs' },
  { from: 'core', to: 'core-migrations', kind: 'holds' },
];

/** Each kind as the Smart View names and colours it. */
export const kinds: Record<BlockKind, { name: string; color: string }> = {
  rust: { name: 'Rust crate', color: '#c0581f' },
  node: { name: 'npm package', color: '#4f9a3a' },
  migrations: { name: 'Schema', color: '#8a5cd0' },
  docker: { name: 'Image', color: '#2f6fe0' },
  service: { name: 'Service', color: '#6b7a86' },
  ci: { name: 'CI', color: '#b8901a' },
  docs: { name: 'Docs', color: '#8a8178' },
};

/** The block a file belongs to, as assay finds it: its path walked up, a folder at a time, to a block's root. */
export function walk(path: string): { checked: string[]; block?: DemoBlock } {
  const checked: string[] = [];
  let current = path;
  for (;;) {
    checked.push(current);
    const block = demoBlocks.find((b) => b.roots.includes(current));
    if (block) return { checked, block };
    const up = current.lastIndexOf('/');
    if (up < 0) break;
    current = current.slice(0, up);
  }
  // then the top: a block whose root is the whole repository (none here)
  checked.push('.');
  return { checked };
}

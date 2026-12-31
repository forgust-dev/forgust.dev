import type { ComponentType } from 'react';
import { Git3Header } from '@/components/blog/git-3-header';
import { LogFramesHeader } from '@/components/blog/log-header';
import { PostCover } from '@/components/blog/post-cover';
import { RunnerSlotsHeader } from '@/components/blog/runner-header';
import type { BlogPost } from '@/lib/blog';

/** Headers drawn for one post, by the name its `header` gives. */
const headers: Record<string, ComponentType<{ className?: string }>> = {
  'git-3': Git3Header,
  'log-frames': LogFramesHeader,
  'runner-slots': RunnerSlotsHeader,
};

/**
 * The art at the top of a post and on its card: its own header when it names one, otherwise the
 * field of trigrams of its title (`cover`).
 */
export function PostHeader({ post, className, cells }: { post: BlogPost; className?: string; cells?: number }) {
  const Header = post.data.header ? headers[post.data.header] : undefined;
  if (Header) return <Header className={className} />;

  return <PostCover title={post.data.title} tokens={post.data.cover} cells={cells} className={className} />;
}

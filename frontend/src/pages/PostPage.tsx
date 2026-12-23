import { FileX2 } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router';
import { Comments } from '@/components/posts/Comments';
import { PostCard } from '@/components/posts/PostCard';
import { Skeleton, StateView } from '@/components/ui';
import { PageHeader } from '@/layouts/PageHeader';
import { findPost } from '@/services/posts';
import type { Post } from '@/types/post';

/** One post with its comments, opened from a notification. */
export default function PostPage() {
  const { place, author = '', id = '' } = useParams();
  const navigate = useNavigate();
  const [post, setPost] = useState<Post | null | undefined>();
  useEffect(() => {
    let current = true;
    void findPost({ id, author, audience: place === 'feed' ? 'everyone' : 'friends' })
      .then((found) => current && setPost(found))
      .catch(() => current && setPost(null));
    return () => {
      current = false;
    };
  }, [id, author, place]);
  return (
    <div className="mx-auto max-w-xl">
      <PageHeader title="Post" back="/notifications" />
      {post === undefined && <Skeleton className="h-64 rounded-3xl!" />}
      {post === null && <StateView icon={FileX2} title="This post isn’t available">It may have been deleted.</StateView>}
      {post && (
        <>
          {/* A new key when the number changes, so the card shows it too. */}
          <PostCard key={post.comments} post={post} wide onGone={() => void navigate('/notifications')} />
          <h2 className="text-headline my-3">Comments</h2>
          <Comments post={post} onCount={(change) => setPost({ ...post, comments: Math.max(0, post.comments + change) })} />
        </>
      )}
    </div>
  );
}

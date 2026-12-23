'use client';

import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

interface FollowButtonProps {
  initialIsFollowing: boolean;
}

export default function FollowButton({ initialIsFollowing }: FollowButtonProps) {
  const [isFollowing, setIsFollowing] = useState(initialIsFollowing);
  const [isHovering, setIsHovering] = useState(false);

  return (
    <Button
      onClick={() => setIsFollowing((following) => !following)}
      onMouseEnter={() => setIsHovering(true)}
      onMouseLeave={() => setIsHovering(false)}
      variant={isFollowing ? 'outline' : 'default'}
      className={cn(
        'rounded-full px-5 text-sm font-bold transition-all',
        isFollowing
          ? isHovering
            ? 'border-red-500/50 bg-red-500/10 text-red-400 hover:bg-red-500/20 hover:border-red-500/50'
            : 'border-muted-foreground bg-transparent text-foreground hover:bg-transparent hover:border-muted-foreground'
          : 'bg-foreground text-background hover:bg-foreground/90 border-transparent',
      )}
    >
      {isFollowing ? (isHovering ? 'Unfollow' : 'Following') : 'Follow'}
    </Button>
  );
}

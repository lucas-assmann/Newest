import { InfiniteData, useMutation, useQueryClient } from "@tanstack/react-query";
import { queryKeys } from "@/lib/query-keys";
import { toggleCommentLike } from "@/services/comment.service";
import type { CommentDTO } from "@/types/Comment.types";
import type { Page } from "@/types/Page.types";

type CommentsCache = InfiniteData<Page<CommentDTO>> | undefined;

/** Aplica uma mudança no comentário `commentId` dentro das páginas da lista. */
function updateComment(
  data: CommentsCache,
  commentId: string,
  change: (c: CommentDTO) => CommentDTO,
): CommentsCache {
  if (!data) return data;
  return {
    ...data,
    pages: data.pages.map((page) => ({
      ...page,
      items: page.items.map((c) => (c.id === commentId ? change(c) : c)),
    })),
  };
}

/**
 * Curtir/descurtir comentário com atualização otimista (como o do post):
 * o coração muda na hora; se a API falhar, volta ao que era.
 */
export function useLikeComment(comment: Pick<CommentDTO, "id" | "postId">) {
  const queryClient = useQueryClient();
  const queryKey = queryKeys.comments(comment.postId);

  return useMutation({
    mutationFn: () => toggleCommentLike(comment.id),
    onMutate: async () => {
      await queryClient.cancelQueries({ queryKey });
      const snapshot = queryClient.getQueryData<CommentsCache>(queryKey);
      queryClient.setQueryData<CommentsCache>(queryKey, (data) =>
        updateComment(data, comment.id, (c) => ({
          ...c,
          isLiked: !c.isLiked,
          likesCount: c.likesCount + (c.isLiked ? -1 : 1),
        })),
      );
      return { snapshot };
    },
    onError: (_error, _vars, context) => {
      queryClient.setQueryData(queryKey, context?.snapshot);
    },
    onSuccess: ({ isLiked, likesCount }) => {
      queryClient.setQueryData<CommentsCache>(queryKey, (data) =>
        updateComment(data, comment.id, (c) => ({ ...c, isLiked, likesCount })),
      );
    },
  });
}

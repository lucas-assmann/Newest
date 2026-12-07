'use client';

import { useMutation, useQueryClient } from '@tanstack/react-query';
import { AlertTriangle, Flag, Heart, MoreVertical, Pencil, Trash2 } from 'lucide-react';
import { useState } from 'react';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown";
import { useCurrentUser } from '@/hooks/useCurrentUser';
import { useLikeComment } from '@/hooks/useLikeComment';
import { getAvatarUrl } from '@/lib/avatar';
import { formatDate } from '@/lib/format';
import { queryKeys } from '@/lib/query-keys';
import { renderContentWithMentions } from "@/lib/render-mentions";
import UserHoverCard from "@/components/user-hover-card";
import { cn } from '@/lib/utils';
import { deleteComment } from '@/services/comment.service';
import { CommentDTO } from '@/types/Comment.types';
import { CommentEditor } from "../comment-editor";
import { DialogNoCloseButton } from "../dialog";
import { ReportDialog } from "../report-dialog";

export default function Comment({ comment }: { comment: CommentDTO }) {
  const { data: currentUser } = useCurrentUser();
  const queryClient = useQueryClient();
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [editing, setEditing] = useState(false);
  const [showReportModal, setShowReportModal] = useState(false);
  const { id, content, author, createdAt, postId, editedAt, likesCount, isLiked } = comment;
  const like = useLikeComment(comment);

  const isOwner = currentUser?.id === author.id;

  const deleteMutation = useMutation({
    mutationFn: () => deleteComment(id),
    onSuccess: () => {
      setShowDeleteModal(false);
      queryClient.invalidateQueries({ queryKey: queryKeys.comments(postId) });
      queryClient.invalidateQueries({ queryKey: queryKeys.posts.all }); // contador de comentários
    },
  });

  return (
    <>
      <DialogNoCloseButton
        open={showDeleteModal}
        onClose={() => setShowDeleteModal(false)}
        title="Deletar comentário?"
        description="Esta ação não pode ser desfeita. O comentário será permanentemente removido."
        icon={<AlertTriangle className="h-6 w-6 text-destructive" />}
        textButton="Deletar"
        onSubmit={() => deleteMutation.mutate()}
        disabled={deleteMutation.isPending}
      />

      {currentUser && !isOwner && (
        <ReportDialog
          open={showReportModal}
          onClose={() => setShowReportModal(false)}
          target={{ commentId: id }}
          what="comentário"
        />
      )}

      <div className="flex gap-3 p-4 bg-card rounded-lg border border-border hover:bg-accent/50 transition-colors">
        <UserHoverCard userId={author.id} label={`Perfil de ${author.name}`} className="shrink-0 self-start rounded-full">
          {/* eslint-disable-next-line @next/next/no-img-element -- avatar do Cloudinary */}
          <img
            src={getAvatarUrl(author.avatar)}
            alt=""
            className="w-10 h-10 rounded-full object-cover ring-2 ring-background transition-opacity hover:opacity-85"
          />
        </UserHoverCard>

        <div className="flex-1 min-w-0">
          <div className="flex items-start justify-between gap-2">
            <div>
              <UserHoverCard userId={author.id} className="block w-fit font-semibold text-sm hover:underline">
                {author.name}
              </UserHoverCard>
              <p className="text-xs text-muted-foreground">
                {formatDate(createdAt)}
                {editedAt && " · editado"}
              </p>
            </div>

            {currentUser && !editing && (
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <button
                    aria-label="Opções do comentário"
                    className="p-1 hover:bg-accent rounded transition-colors cursor-pointer"
                  >
                    <MoreVertical className="h-4 w-4" />
                  </button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end">
                  {isOwner ? (
                    <>
                      <DropdownMenuItem onClick={() => setEditing(true)} className="cursor-pointer">
                        <Pencil className="h-4 w-4 mr-2" />
                        Editar comentário
                      </DropdownMenuItem>
                      <DropdownMenuItem
                        onClick={() => setShowDeleteModal(true)}
                        className="text-destructive focus:text-destructive cursor-pointer"
                      >
                        <Trash2 className="h-4 w-4 mr-2" />
                        Deletar comentário
                      </DropdownMenuItem>
                    </>
                  ) : (
                    <DropdownMenuItem onClick={() => setShowReportModal(true)} className="cursor-pointer">
                      <Flag className="h-4 w-4 mr-2" />
                      Denunciar comentário
                    </DropdownMenuItem>
                  )}
                </DropdownMenuContent>
              </DropdownMenu>
            )}
          </div>

          {editing ? (
            <CommentEditor comment={comment} onDone={() => setEditing(false)} />
          ) : (
            <p className="text-sm mt-2 wrap-break-words">{renderContentWithMentions(content)}</p>
          )}

          <button
            type="button"
            onClick={() => like.mutate()}
            disabled={like.isPending}
            aria-label={isLiked ? "Descurtir comentário" : "Curtir comentário"}
            aria-pressed={isLiked}
            className={cn(
              "mt-2 inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs transition-colors cursor-pointer",
              isLiked ? "text-red-500" : "text-muted-foreground hover:bg-accent",
            )}
          >
            <Heart className={cn("h-3.5 w-3.5", isLiked && "fill-red-500")} />
            {likesCount > 0 && <span>{likesCount}</span>}
          </button>
        </div>
      </div>
    </>
  );
}

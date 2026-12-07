import { cursorParams } from "@/lib/pagination";
import { CommentDTO } from "@/types/Comment.types";
import type { Page } from "@/types/Page.types";
import { api } from "./api";

export const getCommentsByPostId = async (
  postId: string,
  cursor?: string,
): Promise<Page<CommentDTO>> => {
  const { data } = await api.get<Page<CommentDTO>>(`/comment/post/${postId}`, cursorParams(cursor));
  return data;
};

export const createComment = async (commentData: {
  content: string;
  postId: string;
}) => {
  const { data } = await api.post("/comment", commentData);
  return data;
};

export const updateComment = async (commentId: string, content: string): Promise<CommentDTO> => {
  const { data } = await api.patch<CommentDTO>(`/comment/${commentId}`, { content });
  return data;
};

export interface CommentLikeResult {
  commentId: string;
  isLiked: boolean;
  likesCount: number;
}

/** Curte ou descurte (a mesma chamada faz os dois). */
export const toggleCommentLike = async (commentId: string): Promise<CommentLikeResult> => {
  const { data } = await api.patch<CommentLikeResult>(`/comment/${commentId}/like`);
  return data;
};

export const deleteComment = async (commentId: string) => {
  const { data } = await api.delete(`/comment/${commentId}`);
  return data;
};

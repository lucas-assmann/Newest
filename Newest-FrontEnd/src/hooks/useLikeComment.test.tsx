import type { InfiniteData } from "@tanstack/react-query";
import { act, fireEvent, screen, waitFor } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import Comment from "@/components/comment";
import { queryKeys } from "@/lib/query-keys";
import { api } from "@/services/api";
import {
  createTestQueryClient,
  fakeApi,
  renderHookWithQuery,
  renderWithQuery,
} from "@/test-utils/render";
import type { CommentDTO } from "@/types/Comment.types";
import type { Page } from "@/types/Page.types";
import { useLikeComment } from "./useLikeComment";

const comment = (over: Partial<CommentDTO> = {}): CommentDTO => ({
  id: "c1",
  content: "oi",
  postId: "p1",
  authorId: "a",
  createdAt: "2026-12-07T00:00:00Z",
  author: { id: "a", name: "ana", avatar: null },
  likesCount: 2,
  isLiked: false,
  ...over,
});

type Paged = InfiniteData<Page<CommentDTO>>;

function seed() {
  const client = createTestQueryClient();
  client.setQueryData<Paged>(queryKeys.comments("p1"), {
    pages: [{ items: [comment(), comment({ id: "c2" })], nextCursor: null }],
    pageParams: [undefined],
  });
  return client;
}

const items = (client: ReturnType<typeof seed>) =>
  client.getQueryData<Paged>(queryKeys.comments("p1"))!.pages[0].items;

describe("useLikeComment", () => {
  it("muda o coração e o contador na hora, só no comentário clicado", async () => {
    api.defaults.adapter = () => new Promise(() => {}); // API que nunca responde
    const client = seed();
    const { result } = renderHookWithQuery(() => useLikeComment(comment()), client);

    act(() => result.current.mutate());

    await waitFor(() => expect(items(client)[0]).toMatchObject({ isLiked: true, likesCount: 3 }));
    expect(items(client)[1]).toMatchObject({ isLiked: false, likesCount: 2 });
  });

  it("chama PATCH /comment/:id/like e usa o número que a API devolveu", async () => {
    const sent = fakeApi(() => ({ data: { commentId: "c1", isLiked: true, likesCount: 9 } }));
    const client = seed();
    const { result } = renderHookWithQuery(() => useLikeComment(comment()), client);

    await act(() => result.current.mutateAsync());

    expect(sent[0]).toMatchObject({ method: "patch", url: "/comment/c1/like" });
    expect(items(client)[0]).toMatchObject({ isLiked: true, likesCount: 9 });
  });

  it("se a API falhar, desfaz", async () => {
    fakeApi(() => ({ status: 500 }));
    const client = seed();
    const { result } = renderHookWithQuery(() => useLikeComment(comment()), client);

    await act(async () => {
      await result.current.mutateAsync().catch(() => {});
    });

    expect(items(client)[0]).toMatchObject({ isLiked: false, likesCount: 2 });
  });
});

describe("<Comment> (coração)", () => {
  it("mostra o contador e curte ao clicar", async () => {
    const sent = fakeApi((config) =>
      config.url === "/comment/c1/like"
        ? { data: { commentId: "c1", isLiked: true, likesCount: 3 } }
        : { data: { id: "eu" } },
    );
    renderWithQuery(<Comment comment={comment()} />, seed());

    const heart = screen.getByRole("button", { name: "Curtir comentário" });
    expect(heart).toHaveTextContent("2");
    fireEvent.click(heart);

    await waitFor(() => expect(sent.some((c) => c.url === "/comment/c1/like")).toBe(true));
  });
});

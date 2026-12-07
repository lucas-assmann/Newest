import { PublicUser, SearchedUser, User } from "@/types/user.types";
import { api } from "./api";
import { saveAccessToken } from "./auth.service";

export const getMyProfile = async (): Promise<User> => {
  const { data } = await api.get<User>("/user/me");
  return data;
};

/** Atualiza nome, bio e email. A senha tem endpoint próprio: changeMyPassword. */
export const updateMyProfile = async ({
  name,
  bio,
  email,
}: {
  name?: string;
  bio?: string;
  email?: string;
}) => {
  const { data: response } = await api.patch<User>("/user/me", { name, bio, email });
  return response;
};

export const changeMyPassword = async (data: {
  currentPassword: string;
  newPassword: string;
}) => {
  const { data: response } = await api.patch<{ message: string; accessToken?: string }>(
    "/user/me/password",
    data,
  );
  // A troca derruba os logins antigos; a API devolve um token novo para
  // este aparelho continuar logado.
  if (response.accessToken) saveAccessToken(response.accessToken);
  return response;
};

export const searchUsers = async (query: string): Promise<SearchedUser[]> => {
  const { data } = await api.get<SearchedUser[]>("/user/search", {
    params: { q: query },
  });
  return data;
};

export const getUserById = async (id: string): Promise<PublicUser> => {
  const { data } = await api.get<PublicUser>(`/user/${id}`);
  return data;
};

export const uploadAvatar = async (avatarUrl: string): Promise<void> => {
  await api.patch("/user/me", { avatar: avatarUrl });
};

/** Excluir a conta pede a senha (a API confere antes de apagar). */
export const deleteMyAccount = async (password: string) => {
  const { data } = await api.delete("/user/me", { data: { password } });
  return data;
};

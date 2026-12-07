"use client"

import { ArrowBigLeft, Bell, CircleFadingArrowUpIcon, Home, Search, Settings, ShieldAlert, UserPen } from "lucide-react";

import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
} from "@/components/ui/sidebar";
import { useAuth } from "@/hooks/useAuth";
import { useCurrentUser } from "@/hooks/useCurrentUser";
import { useNotifications } from "@/hooks/useNotification";

const items = [
  { title: "Página Inicial", url: "/home", icon: Home },
  { title: "Procurar", url: "/search", icon: Search },
  { title: "Notificações", url: "/notification", icon: Bell },
  { title: "Atualizações", url: "/update", icon: CircleFadingArrowUpIcon },
  { title: "Perfil", url: "/profile", icon: UserPen },
  { title: "Configurações", url: "/settings", icon: Settings }
];

export function AppSidebar() {
  const { logout } = useAuth();
  const { unreadCount } = useNotifications();
  const { data: me } = useCurrentUser();
  // A moderação só aparece para quem está em ADMIN_EMAILS na API.
  const links = me?.isAdmin
    ? [...items, { title: "Moderação", url: "/moderacao", icon: ShieldAlert }]
    : items;

  return (
    <Sidebar>
      <SidebarFooter>
        <SidebarContent>
          <SidebarGroup>
            <SidebarGroupLabel>Newest</SidebarGroupLabel>
            <SidebarGroupContent>
              <SidebarMenu>
                {links.map((item) => (
                  <SidebarMenuItem key={item.title}>
                    <SidebarMenuButton asChild>
                      <a href={item.url}>
                        <item.icon />
                        <span>{item.title}</span>
                        {item.title === "Notificações" && unreadCount > 0 && (
                          <span className="ml-auto bg-red-500 text-white text-[10px] font-bold rounded-full w-4 h-4 flex items-center justify-center">
                            {unreadCount > 9 ? "9+" : unreadCount}
                          </span>
                        )}
                      </a>
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                ))}
              </SidebarMenu>
              <SidebarMenuItem className="cursor-pointer">
                <SidebarMenuButton asChild>
                  <button
                    className="flex items-center gap-2 cursor-pointer"
                    onClick={logout}
                  >
                    <ArrowBigLeft />
                    <span>Sair</span>
                  </button>
                </SidebarMenuButton>
              </SidebarMenuItem>
            </SidebarGroupContent>
          </SidebarGroup>
        </SidebarContent>
      </SidebarFooter>
    </Sidebar>
  )
}
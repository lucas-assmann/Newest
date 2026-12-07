import { Bricolage_Grotesque } from "next/font/google"
import Landing from "@/components/landing"

// Só a página inicial usa: logotipo e título. O resto do app segue em Geist.
const display = Bricolage_Grotesque({ subsets: ["latin"], display: "swap" })

export default function FirstPage() {
  return <Landing displayFont={display.className} />
}

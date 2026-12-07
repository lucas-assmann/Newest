import { Metadata } from "next";
import ModerationClient from "./pageClient";

export const metadata: Metadata = {
  title: "Moderação",
};

export default function Moderation() {
  return <ModerationClient />;
}

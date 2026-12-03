import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "BPM → Agent Recommender | KI-Agenten-Architektur für den Mittelstand",
  description:
    "Modellieren Sie Ihre Geschäftsprozesse in BPMN 2.0 und erhalten Sie eine literaturbasierte KI-Agenten-Architekturempfehlung (K1–K11, R1–R7) inkl. Multi-Agent-Orchestrierung.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="de" className="dark h-full antialiased">
      <body className="h-full overflow-hidden font-sans bg-zinc-950 text-slate-100">{children}</body>
    </html>
  );
}

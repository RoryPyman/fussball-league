import "./globals.css";
import "./analytics.css";
import "./game-entry.css";
import "./dropdown.css";
import "./admin.css";
import "./matchup.css";
import "./chemistry.css";
export const metadata = {
  title: "Fußball League",
  description:
    "The office table football league. Record games, compare Elo ratings and explore player form.",
  icons: { icon: "/favicon.svg" },
};
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}

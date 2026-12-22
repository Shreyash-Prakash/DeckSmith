import '../public/styles.css';
import './globals.css';
export const metadata = {
  title: 'DeckSmith — Deck workshop',
  description: 'Independent Clash Royale deck planning, explainable deck analysis and personalized strategy recommendations.'
};
export default function RootLayout({children}) {
  return <html lang="en" data-theme="dark" suppressHydrationWarning><body>{children}</body></html>;
}

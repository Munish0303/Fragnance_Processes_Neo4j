import './globals.css';

export const metadata = {
  title: 'F&F Graph Explorer',
  description: 'Bloom-style explorer for the Flavour & Fragrance Neo4j graph',
};

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}

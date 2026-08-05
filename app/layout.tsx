import "./globals.css";

export const metadata = {
  title: "Keev",
  description: "Keev what matters.",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}

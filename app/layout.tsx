import { Analytics } from '@vercel/analytics/next'
import type { Metadata, Viewport } from 'next'
import { Anton, Noto_Sans_Kannada, Reddit_Sans } from 'next/font/google'
import './globals.css'
import { GlobalAuthGate } from '../components/auth/GlobalAuthGate'
import { RevealRoot } from '../components/RevealRoot'

const redditSans = Reddit_Sans({
  subsets: ['latin'],
  display: 'swap',
  variable: '--font-reddit',
})

const anton = Anton({
  weight: '400',
  subsets: ['latin'],
  display: 'swap',
  variable: '--font-anton',
})

const notoKannada = Noto_Sans_Kannada({
  subsets: ['kannada'],
  display: 'swap',
  variable: '--font-kannada',
})

export const metadata: Metadata = {
  title: {
    default: 'ELITE ಕನ್ನಡಿಗ | Karnataka Free Fire Tournaments',
    template: '%s | ELITE ಕನ್ನಡಿಗ',
  },
  description:
    'The official ELITE ಕನ್ನಡಿಗ Free Fire gaming community — tournaments, leaderboards, guild wars, and verified match results.',
}

export const viewport: Viewport = {
  colorScheme: 'light',
  themeColor: '#ffffff',
}

export default function RootLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <html
      lang="en"
      data-scroll-behavior="smooth"
      className={`${redditSans.variable} ${anton.variable} ${notoKannada.variable}`}
    >
      <body className="bg-paper text-ink antialiased">
        <RevealRoot />
        <GlobalAuthGate>{children}</GlobalAuthGate>
        <Analytics />
      </body>
    </html>
  )
}

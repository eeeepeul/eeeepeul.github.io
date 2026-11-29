import type { Metadata, Viewport } from 'next'
import type { ReactNode } from 'react'
import { preload } from 'react-dom'
import { assetPath } from '../lib/asset-path.mjs'
import { RENDER_BUDGET_SCRIPT } from '../lib/render-budget.mjs'
import { CompassCursor } from '../components/site/CompassCursor'
import { NavigationBridge } from '../components/site/NavigationBridge'
import { RotateNotice } from '../components/site/RotateNotice'
import { SharedVisitRecorder } from '../components/site/SharedVisitRecorder'
import './globals.css'
import './map-skin.css'
import './max-ui.css'
import './custom-sidebar-skin.css'

export const metadata: Metadata = {
  // where the site is, so the picture of a shared link (app/opengraph-image.jpg) is given by its full address
  metadataBase: new URL('https://eeeepeul.github.io'),
  // the words on the browser's tab: the same on every page
  title: 'MIBALHWA HOUSE',
}

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
  themeColor: '#FFFFFF',
}

// The planet's pictures are asked for in the page's head, so they come down at the same time as the
// code that draws the planet (which is big) instead of after it.
const PLANET_PICTURES = ['maps/globe-map.webp', 'maps/globe-land.webp?v=5', 'maps/milky-way.webp', 'maps/milky-way-2.webp']

export default function RootLayout({ children }: Readonly<{ children: ReactNode }>) {
  PLANET_PICTURES.forEach((picture) => preload(assetPath(picture), { as: 'image' }))
  return (
    <html lang="ko">
      <head>
        {/* before the page's own code: large and fast screens are asked no more than a laptop (lib/render-budget.mjs) */}
        <script dangerouslySetInnerHTML={{ __html: RENDER_BUDGET_SCRIPT }} />
      </head>
      <body>
        <SharedVisitRecorder />
        <NavigationBridge />
        <CompassCursor />
        {children}
        <RotateNotice />
      </body>
    </html>
  )
}

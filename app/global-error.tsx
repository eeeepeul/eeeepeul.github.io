'use client'

import { useEffect, useState } from 'react'
import { isMissingCode, takeReload } from '../lib/load-failure.mjs'

// Shown in place of the whole page when it stops with an error. If pieces of its code could not be loaded (most often
// the site was published anew while the page was open), it loads itself again once; otherwise, or if that does not help,
// it says so in Korean with a key to open it again. It stands alone, without the site's styles.
export default function GlobalError({ error }: { error: Error }) {
  const [reloading, setReloading] = useState(() => isMissingCode(error))

  useEffect(() => {
    console.error(error)
    let storage: Storage | null = null
    try {
      storage = window.sessionStorage
    } catch {
      // storage is shut: nothing is noted, and the page is not loaded again by itself
    }
    if (storage && takeReload(error, storage)) window.location.reload()
    else setReloading(false)
  }, [error])

  return (
    <html lang="ko">
      <body style={{ margin: 0, minHeight: '100vh', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 16, padding: 24, background: '#17161b', color: '#eae2c4', fontFamily: "'Apple SD Gothic Neo', 'Noto Sans KR', sans-serif", textAlign: 'center' }}>
        <title>MIBALHWA HOUSE</title>
        {reloading ? (
          <p style={{ margin: 0 }}>다시 불러오는 중이에요…</p>
        ) : (
          <>
            <p style={{ margin: 0 }}>화면을 불러오지 못했어요.</p>
            <button type="button" onClick={() => window.location.reload()} style={{ padding: '10px 22px', font: 'inherit', color: '#eae2c4', background: '#5e4a42', border: '1px solid #967666', cursor: 'pointer' }}>
              다시 열기
            </button>
          </>
        )}
      </body>
    </html>
  )
}

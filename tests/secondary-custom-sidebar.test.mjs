import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import {
  CustomSidebarContent,
  PixelSidebarPreview,
  getCustomRowLayout,
} from '../components/site/CustomSidebarContent.mjs'

const GLOBAL_STYLES = readFileSync(new URL('../app/globals.css', import.meta.url), 'utf8')

const getLastDeclaration = (selector, property) => {
  let value = null
  for (const [, selectorList, declarations] of GLOBAL_STYLES.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
    if (!selectorList.split(',').map((item) => item.trim()).includes(selector)) continue

    for (const declaration of declarations.split(';')) {
      const separatorIndex = declaration.indexOf(':')
      if (separatorIndex === -1) continue
      if (declaration.slice(0, separatorIndex).trim() !== property) continue
      value = declaration.slice(separatorIndex + 1).trim()
    }
  }
  return value
}

test('uses square corners only for the custom sidebar chrome and controls', () => {
  const squareCornerSelectors = [
    '.color-panel:has(.pixel-custom-sidebar)',
    '.color-panel:has(.pixel-custom-sidebar) .sidebar-close-button',
    '.pixel-sidebar-preview',
    '.pixel-sidebar-question',
    '.pixel-sidebar-question i',
    '.pixel-sidebar-preview-frame',
    '.pixel-sidebar-avatar-small',
    '.pixel-sidebar-tool-stack span',
    '.pixel-custom-row-arrows',
    '.pixel-custom-swatch',
    '.pixel-shoe-swatch',
    '.pixel-sidebar-input',
  ]

  for (const selector of squareCornerSelectors) {
    assert.equal(getLastDeclaration(selector, 'border-radius'), '0', selector)
  }
  assert.equal(getLastDeclaration('.pixel-sidebar-logo span', 'border-radius'), '50%')
})

test('restores the previous character customization sidebar sections', () => {
  const html = renderToStaticMarkup(createElement(CustomSidebarContent))

  assert.match(html, /class="figma-custom-sidebar pixel-custom-sidebar"/)
  // the bar along the top carries no logo, and the question under it has its finishing button
  assert.match(html, /<div class="pixel-sidebar-logo" aria-hidden="true"><\/div>/)
  assert.doesNotMatch(html, /custom-logo-rb/)
  assert.match(html, /<input type="text" placeholder="what&#x27;s on your mind\?"/)
  assert.match(html, /aria-label="오늘 어떤가요"/)
  assert.match(html, /class="pixel-sidebar-avatar-small"/)
  assert.match(html, /data-custom-label="성냥색" data-item-count="4"/)
  assert.match(html, /data-custom-label="표정" data-item-count="6"/)
  assert.match(html, /data-custom-label="불 색" data-item-count="4"/)
  assert.match(html, /data-custom-label="불 형태" data-item-count="5"/)
  assert.match(html, /data-custom-label="신발" data-item-count="4"/)
  assert.equal((html.match(/class="pixel-custom-row"/g) ?? []).length, 5)
  assert.equal((html.match(/class="pixel-custom-swatch pixel-shoe-swatch/g) ?? []).length, 4)
  assert.equal((html.match(/class="pixel-custom-swatch pixel-flame-swatch/g) ?? []).length, 5)
  assert.equal((html.match(/src="[^\"]*flame-shape-0[1-5]\.png"/g) ?? []).length, 5)
  assert.match(html, /class="custom-sidebar-input[^\"]*pixel-sidebar-input[^\"]*"/)
})

test('uses the requested flame color swatches in order', () => {
  const html = renderToStaticMarkup(createElement(CustomSidebarContent))

  assert.match(html, /--flame-tone:#00B9F6/)
  assert.match(html, /--flame-tone:#C50011/)
  assert.match(html, /--flame-tone:#FFD15D/)
  assert.match(html, /--flame-tone:#EBAAD1/)
  assert.match(
    GLOBAL_STYLES,
    /\.pixel-custom-row\[data-custom-label='불 색'\] \.pixel-custom-swatch\s*\{[^}]*background:\s*var\(--flame-tone/s
  )
  assert.doesNotMatch(
    GLOBAL_STYLES,
    /\.pixel-custom-row:nth-child\(3\)[\s\S]*?\.pixel-custom-swatch:nth-child\(2\)[\s\S]*?background:\s*#d5d5d5/
  )
})

test('renders the six supplied expression artworks in order', () => {
  const html = renderToStaticMarkup(createElement(CustomSidebarContent))
  const expressionSources = [...html.matchAll(/class="pixel-expression-shape[^"]*" src="([^"]+)"/g)].map(
    ([, source]) => source
  )

  assert.deepEqual(expressionSources, [
    '/media/expression-01.png',
    '/media/expression-02.png',
    '/media/expression-03.png',
    '/media/expression-04.png',
    '/media/expression-05.png',
    '/media/expression-06.png',
  ])
  assert.match(GLOBAL_STYLES, /\.pixel-expression-swatch\s*\{[^}]*display:\s*grid/s)
  assert.match(GLOBAL_STYLES, /\.pixel-expression-shape\s*\{[^}]*object-fit:\s*contain/s)
})

test('shrinks only the last expression artwork inside its selection button', () => {
  const html = renderToStaticMarkup(createElement(CustomSidebarContent))

  assert.match(
    html,
    /class="pixel-expression-shape pixel-expression-shape-compact" src="\/media\/expression-06\.png"/
  )
  assert.match(html, /class="pixel-expression-shape" src="\/media\/expression-05\.png"/)
  assert.match(
    GLOBAL_STYLES,
    /\.pixel-expression-shape\.pixel-expression-shape-compact\s*\{[^}]*max-height:\s*32px/s
  )
})

test('keeps the input disabled until all custom sections are selected', async () => {
  const { hasCompleteCustomSelection } = await import('../components/site/CustomSidebarContent.mjs')

  assert.equal(hasCompleteCustomSelection({}), false)
  assert.equal(
    hasCompleteCustomSelection({
      'match-color': 0,
      expression: 1,
      'flame-color': 2,
      'flame-shape': 3,
      shoes: 0,
    }),
    true
  )
})

test('fits every flame shape inside its swatch without clipping the source artwork', () => {
  assert.match(GLOBAL_STYLES, /\.pixel-flame-swatch\s*\{[^}]*overflow:\s*hidden/s)
  assert.match(GLOBAL_STYLES, /\.pixel-flame-shape\s*\{[^}]*object-fit:\s*contain/s)
  assert.match(GLOBAL_STYLES, /\.pixel-flame-shape\s*\{[^}]*max-height:\s*42px/s)
})

test('a row shows up to six choices, so the five flame shapes and the six expressions stand in one row each', () => {
  assert.deepEqual(getCustomRowLayout(5, 1), {
    firstItemIndex: 0,
    trackWidth: '100%',
    trackOffset: '0%',
    swatchBasis: 'calc((100% - 12px) / 5)',
  })
  assert.deepEqual(getCustomRowLayout(6, 1), {
    firstItemIndex: 0,
    trackWidth: '100%',
    trackOffset: '0%',
    swatchBasis: 'calc((100% - 15px) / 6)',
  })
})

test('pages a longer row by one full card-and-gap step per hidden card', () => {
  assert.deepEqual(getCustomRowLayout(8, 1), {
    firstItemIndex: 2,
    trackWidth: '100%',
    trackOffset: `calc(-${(2 / 6) * 100}% - 1px)`,
    swatchBasis: 'calc((100% - 15px) / 6)',
  })
})

test('keeps the input button out of the scrollable swatch rows', () => {
  const inputRule = GLOBAL_STYLES.match(/\.pixel-sidebar-input\s*\{([^}]*)\}/s)?.[1] ?? ''
  const disabledInputRule = GLOBAL_STYLES.match(/\.pixel-sidebar-input:disabled\s*\{([^}]*)\}/s)?.[1] ?? ''

  assert.doesNotMatch(inputRule, /position:\s*absolute/)
  assert.match(inputRule, /position:\s*(?:relative|static)/)
  assert.match(disabledInputRule, /opacity:\s*1(?:\.0+)?\b/)
})

test('removes the old overlay spacer below the last swatch row', () => {
  const listRule = GLOBAL_STYLES.match(/\.pixel-sidebar-custom-list\s*\{([^}]*)\}/s)?.[1] ?? ''

  assert.match(listRule, /padding-bottom:\s*0(?:px)?\b/)
  assert.doesNotMatch(listRule, /padding-bottom:\s*53px/)
})

test('puts the selected flame artwork behind the preview head', () => {
  const html = renderToStaticMarkup(createElement(PixelSidebarPreview, { flameShapeIndex: 2 }))
  const wideSwirlHtml = renderToStaticMarkup(createElement(PixelSidebarPreview, { flameShapeIndex: 3 }))
  const flameRule = GLOBAL_STYLES.match(/\.pixel-sidebar-character-flame\s*\{([^}]*)\}/s)?.[1] ?? ''

  assert.match(html, /class="pixel-sidebar-character-flame"/)
  assert.match(html, /data-flame-src="\/media\/flame-shape-03\.png"/)
  assert.match(html, /--character-flame-color:#00B9F6/)
  assert.match(html, /--character-flame-offset-x:0%/)
  assert.match(wideSwirlHtml, /data-flame-src="\/media\/flame-shape-04\.png"/)
  assert.match(wideSwirlHtml, /--character-flame-offset-x:20%/)
  assert.match(GLOBAL_STYLES, /\.pixel-sidebar-character-flame\s*\{[^}]*position:\s*absolute/s)
  assert.match(GLOBAL_STYLES, /\.pixel-sidebar-character-flame\s*\{[^}]*z-index:\s*0/s)
  assert.match(GLOBAL_STYLES, /\.pixel-sidebar-character-flame\s*\{[^}]*height:\s*60px/s)
  assert.match(GLOBAL_STYLES, /\.pixel-sidebar-character-flame\s*\{[^}]*max-width:\s*60px/s)
  assert.match(flameRule, /mask-image:/)
  assert.match(flameRule, /bottom:\s*68px/)
  assert.match(flameRule, /transform:\s*translateX\(calc\(-50%\s*\+\s*var\(--character-flame-offset-x/)
  assert.doesNotMatch(flameRule, /top:/)
})

test('keeps the preview flame clear of the top edge by lowering the match character', () => {
  assert.equal(getLastDeclaration('.pixel-sidebar-character', 'top'), 'calc(50% + 6px)')
})

test('orders the preview tools as expression, split match-and-flame colors, then shoes', () => {
  const html = renderToStaticMarkup(
    createElement(PixelSidebarPreview, {
      matchColorIndex: 1,
      expressionIndex: 2,
      shoeIndex: 3,
      flameColorIndex: 2,
    })
  )
  const toolOrder = [...html.matchAll(/data-preview-tool="([^"]+)"/g)].map(([, tool]) => tool)

  assert.deepEqual(toolOrder, ['expression', 'match-flame-colors', 'shoes'])
  assert.match(html, /class="pixel-sidebar-tool-expression"[^>]*data-expression-src="\/media\/expression-03\.png"/)
  assert.match(html, /class="pixel-sidebar-tool-head"/)
  assert.match(html, /class="pixel-sidebar-tool-expression-art"[^>]*src="\/media\/expression-03\.png"/)
  assert.match(html, /class="pixel-sidebar-tool-colors"[^>]*--tool-match-tone:#D90000;--tool-flame-tone:#FFD15D/)
  assert.match(html, /class="pixel-sidebar-tool-match-color"/)
  assert.match(html, /class="pixel-sidebar-tool-flame-color"/)
  assert.match(html, /class="pixel-sidebar-tool-shoes"[^>]*data-shoe-src="\/media\/custom-shoe-04\.png"/)
  assert.equal(getLastDeclaration('.pixel-sidebar-tool-stack span', 'background'), '#f1f1f1')
  assert.equal(getLastDeclaration('.pixel-sidebar-tool-match-color', 'background'), 'var(--tool-match-tone, #DBDCDC)')
  assert.equal(getLastDeclaration('.pixel-sidebar-tool-flame-color', 'background'), 'var(--tool-flame-tone, #00B9F6)')
})

test('shows the selected flame shape and color in the passport-style avatar', () => {
  const html = renderToStaticMarkup(
    createElement(PixelSidebarPreview, { flameShapeIndex: 2, flameColorIndex: 1 })
  )

  assert.match(html, /class="pixel-sidebar-avatar-flame"/)
  assert.match(html, /data-flame-src="\/media\/flame-shape-03\.png"/)
  assert.match(html, /--avatar-flame-color:#C50011/)
  assert.match(html, /--avatar-flame-offset-x:0%/)
  assert.match(
    GLOBAL_STYLES,
    /\.pixel-sidebar-avatar-flame\s*\{[^}]*position:\s*absolute;[^}]*z-index:\s*0;[^}]*mask-image:\s*var\(--avatar-flame-image\)/s
  )
  assert.equal(getLastDeclaration('.pixel-sidebar-avatar-flame', 'top'), '2px')
  assert.equal(getLastDeclaration('.pixel-sidebar-avatar-flame', 'height'), '36px')
  assert.equal(getLastDeclaration('.pixel-sidebar-avatar-face', 'top'), '22px')
  assert.equal(getLastDeclaration('.pixel-sidebar-avatar-expression', 'top'), '28px')
})

test('renders the approved slender match body with a separate rounded head layer', () => {
  const html = renderToStaticMarkup(createElement(PixelSidebarPreview, { matchColorIndex: 2 }))

  assert.match(html, /class="pixel-sidebar-character-silhouette"/)
  assert.match(html, /data-silhouette-src="\/media\/match-character\.svg"/)
  assert.match(html, /--match-character-image:url\(\/media\/match-character\.svg\)/)
  assert.match(html, /--character-tone:#E3C2A4/)
  assert.match(html, /class="pixel-sidebar-character-head"/)
  assert.match(html, /data-head-src="\/media\/match-character-head\.svg"/)
  assert.match(html, /--character-head-tone:#7B4D31/)
  assert.match(GLOBAL_STYLES, /\.pixel-sidebar-character-head\s*\{[^}]*mask-image:\s*var\(--match-character-head-image\)/s)
  assert.match(
    GLOBAL_STYLES,
    /\.pixel-sidebar-character\s*>\s*\.pixel-sidebar-character-silhouette\s*\{[^}]*width:\s*48px;[^}]*left:\s*50%;[^}]*transform:\s*translateX\(-50%\)/s
  )
  assert.doesNotMatch(
    GLOBAL_STYLES,
    /\.pixel-sidebar-character\s*>\s*\.pixel-sidebar-character-silhouette\s*\{[^}]*scaleX\(/s
  )
  assert.doesNotMatch(
    GLOBAL_STYLES,
    /\.pixel-sidebar-character\s*>\s*\.pixel-sidebar-character-silhouette\s*\{[^}]*clip-path:/s
  )
})

test('puts the selected expression artwork inside both match heads', () => {
  const html = renderToStaticMarkup(createElement(PixelSidebarPreview, { expressionIndex: 4 }))

  assert.match(html, /class="pixel-sidebar-character-expression[^\"]*"[^>]*data-expression-src="\/media\/expression-05\.png"/)
  assert.match(html, /class="pixel-sidebar-avatar-expression[^\"]*"[^>]*data-expression-src="\/media\/expression-05\.png"/)
  assert.match(
    GLOBAL_STYLES,
    /\.pixel-sidebar-character-expression\s*\{[^}]*position:\s*absolute;[^}]*top:\s*1px;[^}]*z-index:\s*3;[^}]*width:\s*16px;[^}]*height:\s*20px;[^}]*object-fit:\s*contain/s
  )
  assert.match(
    GLOBAL_STYLES,
    /\.pixel-sidebar-avatar-expression\s*\{[^}]*position:\s*absolute;[^}]*top:\s*13px;[^}]*z-index:\s*3;[^}]*width:\s*23px;[^}]*height:\s*22px;[^}]*object-fit:\s*contain/s
  )
  assert.match(GLOBAL_STYLES, /\.pixel-expression-shape\s*\{[^}]*max-height:\s*38px/s)
})

test('keeps the round-eyed expression uncut and fills its eye interiors white', () => {
  const html = renderToStaticMarkup(createElement(PixelSidebarPreview, { expressionIndex: 1 }))

  assert.match(html, /class="pixel-sidebar-character-expression-fill"[^>]*data-expression-fill-src="\/media\/expression-02-fill\.svg"/)
  assert.match(html, /class="pixel-sidebar-avatar-expression-fill"[^>]*data-expression-fill-src="\/media\/expression-02-fill\.svg"/)
  assert.doesNotMatch(GLOBAL_STYLES, /\.pixel-sidebar-character-expression\s*\{[^}]*mask-image:/s)
  assert.doesNotMatch(GLOBAL_STYLES, /\.pixel-sidebar-avatar-expression\s*\{[^}]*mask-image:/s)
  assert.match(GLOBAL_STYLES, /\.pixel-sidebar-character-expression-fill\s*\{[^}]*z-index:\s*3/s)
  assert.match(GLOBAL_STYLES, /\.pixel-sidebar-avatar-expression-fill\s*\{[^}]*z-index:\s*3/s)
})

test('shrinks only the first expression inside the match heads', () => {
  const compactHtml = renderToStaticMarkup(createElement(PixelSidebarPreview, { expressionIndex: 0 }))
  const compactAngryHtml = renderToStaticMarkup(createElement(PixelSidebarPreview, { expressionIndex: 4 }))
  const compactSmileHtml = renderToStaticMarkup(createElement(PixelSidebarPreview, { expressionIndex: 5 }))
  const regularHtml = renderToStaticMarkup(createElement(PixelSidebarPreview, { expressionIndex: 3 }))

  assert.match(compactHtml, /class="pixel-sidebar-character-expression pixel-sidebar-expression-compact"/)
  assert.match(compactHtml, /class="pixel-sidebar-avatar-expression pixel-sidebar-expression-compact"/)
  assert.match(compactAngryHtml, /class="pixel-sidebar-character-expression pixel-sidebar-expression-compact"[^>]*data-expression-src="\/media\/expression-05\.png"/)
  assert.match(compactAngryHtml, /class="pixel-sidebar-avatar-expression pixel-sidebar-expression-compact pixel-sidebar-expression-angry"[^>]*data-expression-src="\/media\/expression-05\.png"/)
  assert.match(compactSmileHtml, /class="pixel-sidebar-character-expression pixel-sidebar-expression-compact"[^>]*data-expression-src="\/media\/expression-06\.png"/)
  assert.match(compactSmileHtml, /class="pixel-sidebar-avatar-expression pixel-sidebar-expression-compact"[^>]*data-expression-src="\/media\/expression-06\.png"/)
  assert.doesNotMatch(regularHtml, /pixel-sidebar-expression-compact/)
  assert.match(
    GLOBAL_STYLES,
    /\.pixel-sidebar-character-expression\.pixel-sidebar-expression-compact\s*\{[^}]*top:\s*2px;[^}]*width:\s*12px;[^}]*height:\s*16px/s
  )
  assert.match(
    GLOBAL_STYLES,
    /\.pixel-sidebar-avatar-expression\.pixel-sidebar-expression-compact\s*\{[^}]*top:\s*15px;[^}]*width:\s*18px;[^}]*height:\s*16px/s
  )
  assert.match(
    GLOBAL_STYLES,
    /\.pixel-sidebar-avatar-expression\.pixel-sidebar-expression-compact\.pixel-sidebar-expression-angry\s*\{[^}]*width:\s*23px;[^}]*height:\s*22px/s
  )
})

test('keeps match body peach while match-color swatches recolor only the rounded head', () => {
  const html = renderToStaticMarkup(createElement(CustomSidebarContent))

  for (const tone of ['#DBDCDC', '#D90000', '#7B4D31', '#9BDAD3']) {
    assert.match(html, new RegExp(`--match-tone:${tone}`))
  }
  assert.match(html, /--character-tone:#E3C2A4/)
})

test('enlarges the current match head in the avatar card with the selected head and body colors', () => {
  const html = renderToStaticMarkup(createElement(PixelSidebarPreview, { matchColorIndex: 1 }))

  assert.match(html, /class="pixel-sidebar-avatar-small"[^>]*--avatar-head-tone:#D90000/)
  assert.match(html, /--avatar-body-tone:#E3C2A4/)
  assert.match(html, /class="pixel-sidebar-avatar-face"[^>]*data-avatar-head-src="\/media\/match-character-head-avatar\.svg"/)
  assert.match(GLOBAL_STYLES, /\.pixel-sidebar-avatar-face\s*\{[^}]*mask-image:\s*var\(--avatar-head-image\)/s)
  assert.match(
    GLOBAL_STYLES,
    /\.pixel-sidebar-avatar-face\s*\{[^}]*position:\s*absolute;[^}]*top:\s*7px;[^}]*width:\s*33px;[^}]*height:\s*35px/s
  )
  assert.match(GLOBAL_STYLES, /\.pixel-sidebar-avatar-body\s*\{[^}]*background:\s*var\(--avatar-body-tone/s)
  assert.match(GLOBAL_STYLES, /\.pixel-sidebar-avatar-body\s*\{[^}]*width:\s*18px;[^}]*height:\s*29px/s)
  assert.match(
    GLOBAL_STYLES,
    /\.pixel-sidebar-avatar-body\s*\{[^}]*clip-path:\s*polygon\(0\.5px\s+0,\s*calc\(100%\s*-\s*0\.5px\)\s+0,\s*100%\s+100%,\s*0\s+100%\)/s
  )
})

test('uses the supplied shoe silhouette for the preview and shoe swatches', () => {
  const html = renderToStaticMarkup(createElement(PixelSidebarPreview, { shoeIndex: 2 }))
  const greenHtml = renderToStaticMarkup(createElement(PixelSidebarPreview, { shoeIndex: 1 }))
  const sidebar = renderToStaticMarkup(createElement(CustomSidebarContent))

  assert.match(html, /class="pixel-sidebar-character-shoe"/)
  assert.match(html, /data-shoe-src="\/media\/custom-shoe-03\.png"/)
  assert.match(html, /data-shoe-index="2"/)
  assert.match(html, /--character-shoe-offset-x:-16%/)
  assert.match(html, /--character-shoe-width:60%/)
  assert.match(greenHtml, /--character-shoe-offset-x:-16%/)
  assert.match(greenHtml, /--character-shoe-width:51%/)
  assert.match(html, /--character-shoe-image:url\(\/media\/custom-shoe-03\.png\)/)
  for (const index of [1, 2, 3, 4]) {
    assert.match(sidebar, new RegExp(`--shoe-image:url\\(/media/custom-shoe-0${index}\\.png\\)`))
  }
  assert.match(GLOBAL_STYLES, /\.pixel-sidebar-character-shoe\s*\{[^}]*mask-image:\s*var\(--character-shoe-image\)/s)
  assert.match(GLOBAL_STYLES, /\.pixel-sidebar-character-shoe\s*\{[^}]*mask-position:\s*center top;/s)
  assert.match(GLOBAL_STYLES, /\.pixel-sidebar-character-shoe\s*\{[^}]*transform:\s*translateX\(calc\(-50%\s*\+\s*var\(--character-shoe-offset-x/s)
  assert.match(GLOBAL_STYLES, /\.pixel-shoe-swatch::before\s*\{[^}]*mask-image:\s*var\(--shoe-image\)/s)
})

test('renders each supplied shoe tone in the matching shoe swatch', () => {
  const html = renderToStaticMarkup(createElement(PixelSidebarPreview, { shoeIndex: 0 }))
  const sidebar = renderToStaticMarkup(createElement(CustomSidebarContent))

  assert.match(html, /--shoe-tone:#ED361E/)
  for (const tone of ['#ED361E', '#90EC62', '#313D77', '#222222']) {
    assert.match(sidebar, new RegExp(`--shoe-tone:${tone}`))
  }
  assert.match(
    GLOBAL_STYLES,
    /\.pixel-sidebar-character-shoe\s*\{[^}]*bottom:\s*-23px;[^}]*z-index:\s*3/s
  )
  assert.match(GLOBAL_STYLES, /\.pixel-sidebar-character-shoe\s*\{[^}]*width:\s*var\(--character-shoe-width,\s*73%\);[^}]*height:\s*31px/s)
})

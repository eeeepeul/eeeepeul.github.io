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
  assert.match(html, /data-custom-label="표정" data-item-count="5"/)
  assert.match(html, /data-custom-label="불 색" data-item-count="4"/)
  assert.match(html, /data-custom-label="불 형태" data-item-count="5"/)
  assert.match(html, /data-custom-label="신발" data-item-count="4"/)
  assert.equal((html.match(/class="pixel-custom-row"/g) ?? []).length, 5)
  assert.equal((html.match(/class="pixel-custom-swatch pixel-shoe-swatch/g) ?? []).length, 4)
  assert.equal((html.match(/class="pixel-custom-swatch pixel-flame-swatch/g) ?? []).length, 5)
  assert.equal((html.match(/src="\/media\/match\/flame-[0-4]-close\.png"/g) ?? []).length, 5)
  // every row shows all its choices, so none has arrows
  assert.equal((html.match(/class="pixel-custom-row-arrows"/g) ?? []).length, 0)
  assert.match(html, /class="custom-sidebar-input[^\"]*pixel-sidebar-input[^\"]*"/)
})

test('uses the requested flame color swatches in order', () => {
  const html = renderToStaticMarkup(createElement(CustomSidebarContent))

  assert.match(html, /--flame-tone:#375C4B/)
  assert.match(html, /--flame-tone:#5C300D/)
  assert.match(html, /--flame-tone:#F7E97A/)
  assert.match(html, /--flame-tone:#9B939C/)
  assert.match(
    GLOBAL_STYLES,
    /\.pixel-custom-row\[data-custom-label='불 색'\] \.pixel-custom-swatch\s*\{[^}]*background:\s*var\(--flame-tone/s
  )
  assert.doesNotMatch(
    GLOBAL_STYLES,
    /\.pixel-custom-row:nth-child\(3\)[\s\S]*?\.pixel-custom-swatch:nth-child\(2\)[\s\S]*?background:\s*#d5d5d5/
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

test('a row of five or of four shows all its choices at once, each an equal share of the row', () => {
  assert.deepEqual(getCustomRowLayout(5, 0), {
    firstItemIndex: 0,
    trackWidth: '100%',
    trackOffset: '0%',
    swatchBasis: 'calc((100% - 12px) / 5)',
  })
  assert.equal(getCustomRowLayout(4, 0).swatchBasis, 'calc((100% - 9px) / 4)')
  // neither has anything to turn to
  assert.equal(getCustomRowLayout(5, 1).trackOffset, '0%')
  assert.equal(getCustomRowLayout(4, 1).trackOffset, '0%')
})

test('pages a longer row by one full card-and-gap step per hidden card', () => {
  assert.deepEqual(getCustomRowLayout(10, 1), {
    firstItemIndex: 5,
    trackWidth: '100%',
    trackOffset: 'calc(-100% - 3px)',
    swatchBasis: 'calc((100% - 12px) / 5)',
  })
})

test('the choices of the second pages are squares', () => {
  const skin = readFileSync(new URL('../app/custom-sidebar-skin.css', import.meta.url), 'utf8')
  assert.match(skin, /\.second-stage \.pixel-custom-sidebar \.pixel-shoe-swatch \{[^}]*height:\s*auto;[^}]*aspect-ratio:\s*1 \/ 1;/s)
})

test('the rows of four are rectangles, and the INPUT key is 42 high and in capitals', () => {
  const skin = readFileSync(new URL('../app/custom-sidebar-skin.css', import.meta.url), 'utf8')
  assert.match(skin, /\.pixel-custom-row\[data-item-count='4'\] \.pixel-custom-swatch \{[^}]*height:\s*77px;[^}]*aspect-ratio:\s*auto;/s)
  assert.match(skin, /\.second-stage \.pixel-custom-sidebar \.pixel-sidebar-input \{\s*flex: 0 0 42px;[^}]*text-transform:\s*uppercase;/s)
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

test('each choice that is a drawing shows the new drawing, in order, and every shoe', () => {
  const html = renderToStaticMarkup(createElement(CustomSidebarContent))
  const sources = (className) => [...html.matchAll(new RegExp(`class="${className}" src="([^"]+)"`, 'g'))].map(([, src]) => src)

  for (const [className, part, count] of [['pixel-expression-shape', 'face', 5], ['pixel-flame-shape', 'flame', 5], ['pixel-shoe-shape', 'shoe', 4]]) {
    assert.deepEqual(sources(className), Array.from({ length: count }, (_, i) => `/media/match/${part}-${i}-close.png`))
  }
  for (const tone of ['#FBFBE9', '#EEEFBC', '#B2B373', '#B4B698']) assert.match(html, new RegExp(`--match-tone:${tone}`))
})

test('the preview puts the match together from the chosen parts, in the corner square and the little tools too', () => {
  const html = renderToStaticMarkup(
    createElement(PixelSidebarPreview, { matchColorIndex: 1, expressionIndex: 2, shoeIndex: 3, flameColorIndex: 2, flameShapeIndex: 1 })
  )
  const preview = html.slice(html.indexOf('class="pixel-sidebar-character"'), html.indexOf('class="pixel-sidebar-tool-stack"'))
  // from the back to the front: flame, stick, head, face, shoe
  assert.deepEqual(
    [...preview.matchAll(/<img class="match-figure__part match-figure__part--(\w+)" src="([^"]+)"/g)].map(([, name, src]) => `${name} ${src}`),
    ['flame /media/match/flame-1-2.webp', 'stick /media/match/stick.png', 'head /media/match/head-1.png', 'face /media/match/face-2.webp', 'shoe /media/match/shoe-3.png']
  )
  assert.deepEqual([...html.matchAll(/data-preview-tool="([^"]+)"/g)].map(([, tool]) => tool), ['expression', 'match-flame-colors', 'shoes', 'spare'])
  assert.match(html, /class="pixel-sidebar-tool-colors"[^>]*--tool-match-tone:#EEEFBC;--tool-flame-tone:#F7E97A/)
  assert.match(html, /class="pixel-sidebar-tool-shoes"[^>]*><img src="\/media\/match\/shoe-3-close\.png"/)
  const corner = html.slice(html.indexOf('class="pixel-sidebar-avatar-small"'))
  assert.match(corner, /flame-1-2\.webp/)
  assert.doesNotMatch(corner, /shoe-/)
})

test('before anything is chosen the preview shows the bare match with a white head', () => {
  const html = renderToStaticMarkup(createElement(PixelSidebarPreview, {}))
  const preview = html.slice(html.indexOf('class="pixel-sidebar-character"'), html.indexOf('class="pixel-sidebar-tool-stack"'))
  assert.match(preview, /head-0\.png/)
  assert.doesNotMatch(preview, /flame-|face-|shoe-/)
})

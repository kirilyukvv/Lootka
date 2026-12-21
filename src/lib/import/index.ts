import { isHalyk, parseHalyk } from './halyk'
import { isKaspi, parseKaspi } from './kaspi'
import { type ParsedAccount, type TextItem, StatementError } from './types'

export { StatementError }
export type { ParsedAccount, ParsedRow } from './types'

export function parseItems(items: TextItem[]): ParsedAccount[] {
  if (isKaspi(items)) return [parseKaspi(items)]
  if (isHalyk(items)) return parseHalyk(items)
  throw new StatementError('unknown_format')
}

/** Read a statement PDF on the device. The file itself never leaves the phone. */
export async function parseStatement(file: File): Promise<ParsedAccount[]> {
  const pdfjs = await import('pdfjs-dist')
  pdfjs.GlobalWorkerOptions.workerSrc = (await import('pdfjs-dist/build/pdf.worker.min.mjs?url')).default
  let doc
  try {
    doc = await pdfjs.getDocument({ data: new Uint8Array(await file.arrayBuffer()) }).promise
  } catch {
    throw new StatementError('unknown_format', 'not a pdf')
  }
  const items: TextItem[] = []
  for (let p = 1; p <= doc.numPages; p++) {
    const content = await (await doc.getPage(p)).getTextContent()
    for (const it of content.items) {
      if ('str' in it) items.push({ page: p, x: it.transform[4], y: it.transform[5], str: it.str })
    }
  }
  return parseItems(items)
}

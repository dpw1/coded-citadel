/** Strip the site how-to comment block so console paste stays runnable. */
export function sourceForClipboard(source) {
  if (!source) return ''
  return String(source)
    .replace(/\r\n/g, '\n')
    .replace(/\n*\/\/\s*==CC-HowTo==[\s\S]*?\/\/\s*==\/CC-HowTo==\s*/g, '\n\n')
    .trim()
}

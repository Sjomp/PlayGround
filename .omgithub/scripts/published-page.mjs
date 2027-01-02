// Playwright's pageerror can lack a stack for parse failures. Chromium reports
// the document coordinates separately, even for an unterminated inline script.
export async function watchPublishedPage(page, url, failures) {
  const origin = new URL(url).origin
  const report = message => { if (failures.length < 4) failures.push(message) }
  page.on('pageerror', () => report('JavaScript exception'))
  page.on('response', response => {
    if (response.status() >= 400 && new URL(response.url()).origin === origin) report('HTTP ' + response.status())
  })
  const session = await page.context().newCDPSession(page)
  session.on('Runtime.exceptionThrown', ({ exceptionDetails: detail }) => {
    if (detail.exception?.className !== 'SyntaxError' || failures[0]?.startsWith('JavaScript syntax error')) return
    const reason = detail.exception.description?.split('\n', 1)[0] === 'SyntaxError: Unexpected end of input' ? ' (unexpected end of input)' : ''
    const location = detail.url === url || detail.url === new URL('index.html', url).href
      ? ' in index.html at ' + (detail.lineNumber + 1) + ':' + (detail.columnNumber + 1) : ''
    failures.unshift('JavaScript syntax error' + reason + location)
  })
  await session.send('Runtime.enable')
}

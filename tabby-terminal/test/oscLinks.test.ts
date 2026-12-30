import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { it } from 'node:test'
import type { Terminal } from '@xterm/xterm'
import { reuseRepaintedLinks } from '../src/frontends/oscLinks.ts'

const XTerm = createRequire(import.meta.url)('@xterm/xterm').Terminal

function link (uri: string, params = ''): string {
    return `\x1b]8;${params};${uri}\x07file\x1b]8;;\x07`
}

function write (term: Terminal, data: string): Promise<void> {
    return new Promise(resolve => term.write(data, resolve))
}

it('reuses markers for anonymous links repainted in place, not other columns or targets', async t => {
    const term: Terminal = new XTerm({ allowProposedApi: true })
    t.after(() => term.dispose())
    reuseRepaintedLinks(term)
    const frame = `\r\x1b[2K${link('file:///one')} ${link('file:///one')}`
    await write(term, frame.repeat(10000))
    assert.equal(term.markers.length, 2)
    assert.equal(term.buffer.active.getLine(0)?.translateToString(true), 'file file')
    await write(term, `\r${link('file:///one')}\r${link('file:///two')}`.repeat(5000))
    assert.equal(term.markers.length, 3)
    const core = term['_core']
    const row = core._bufferService.buffer.lines.get(0)
    assert.equal(core._oscLinkService.getLinkData(row._extendedAttrs[0].urlId).uri, 'file:///two')
    assert.equal(core._oscLinkService.getLinkData(row._extendedAttrs[5].urlId).uri, 'file:///one')
})

it('keeps explicit IDs, different rows and recycled lines independent', async t => {
    const term: Terminal = new XTerm({ allowProposedApi: true, rows: 3, scrollback: 1 })
    t.after(() => term.dispose())
    reuseRepaintedLinks(term)
    const uri = 'file:///same'
    await write(term, `${link(uri)}\r${link(uri, 'id=a')}\r${link(uri, 'id=b')}\r\n${link(uri)}`)
    assert.equal(term.markers.length, 4)
    await write(term, '\r\n'.repeat(6))
    assert.equal(term.markers.length, 0)
    await write(term, `\r${link(uri)}\r${link(uri)}`)
    assert.equal(term.markers.length, 1)
    assert.equal(term.markers[0].line, 3)
})

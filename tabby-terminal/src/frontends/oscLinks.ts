import type { Terminal } from '@xterm/xterm'

export function reuseRepaintedLinks (terminal: Terminal): void {
    const core = terminal['_core']
    const links = core._oscLinkService
    const register = links.registerLink.bind(links)
    const byLine = new WeakMap<object, Map<number, number[]>>()

    // xterm 6 creates a fresh marker on every anonymous OSC 8 repaint, even after erase-in-line.
    links.registerLink = (data: { id?: string, uri: string }) => {
        if (data.id !== undefined) {
            return register(data)
        }
        const buffer = core._bufferService.buffer
        const line = buffer.lines.get(buffer.ybase + buffer.y)
        let columns = byLine.get(line)
        if (!columns) {
            columns = new Map()
            byLine.set(line, columns)
        }
        const recent = columns.get(buffer.x) ?? []
        for (const previous of recent) {
            if (links.getLinkData(previous)?.uri === data.uri) {
                links.addLineToLink(previous, buffer.ybase + buffer.y)
                return previous
            }
        }
        const id = register(data)
        // Buffer lines get recycled, so keep only a few IDs and never retain the URIs.
        if (recent.length === 4) {
            recent.shift()
        }
        recent.push(id)
        columns.set(buffer.x, recent)
        return id
    }
}

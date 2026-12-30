import type { WebglAddon } from '@xterm/addon-webgl'

export function syncWebglAtlas (addon: WebglAddon): void {
    const renderer = (addon as any)._renderer
    const update = renderer._updateModel.bind(renderer)
    // Each terminal sharing the atlas has its own GPU textures and cached glyph coordinates.
    let relocated = false
    addon.onRemoveTextureAtlasCanvas(() => { relocated = true })
    renderer._updateModel = (start: number, end: number) => {
        if (!relocated) {
            update(start, end)
        }
        // A merge can move glyphs mid-update and replace a page with one of the same version.
        while (relocated) {
            relocated = false
            const atlas = renderer._charAtlas
            atlas._requestClearModel = false
            renderer._glyphRenderer.value.setAtlas(atlas)
            renderer._clearModel(true)
            update(0, renderer._terminal.rows - 1)
        }
    }
}

/**
 * Disposes a WebGL addon without leaking its renderer.
 *
 * @xterm/addon-webgl <= 0.19 never disposes WebglRenderer._cursorBlinkStateManager (it is not
 * registered for disposal), so its 600ms blink interval keeps the disposed renderer - and
 * through it the whole Terminal, its scrollback and the frontend - alive forever. Dispose it
 * explicitly first. Fixed upstream in addon-webgl 0.20 (xtermjs/xterm.js#5817); drop this then.
 */
export function disposeWebglAddon (addon: WebglAddon|undefined): void {
    try {
        (addon as any)?._renderer?._cursorBlinkStateManager?.dispose()
    } catch { }
    addon?.dispose()
}

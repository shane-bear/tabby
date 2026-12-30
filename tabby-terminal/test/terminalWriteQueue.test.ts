import assert from 'node:assert/strict'
import { it } from 'node:test'
import { TerminalWriteQueue } from '../src/terminalWriteQueue.ts'

it('coalesces bursts without delaying a single write by a timer', async () => {
    const writes: string[] = []
    const queue = new TerminalWriteQueue(async data => { writes.push(data) })
    const first = queue.enqueue('a')
    await Promise.resolve()
    assert.deepEqual(writes, ['a'])
    await first
    const data = ['\x1b[', '32m', '中文', '\r', '\n', ...Array(10000).fill('x')]
    await Promise.all(data.map(chunk => queue.enqueue(chunk)))
    assert.deepEqual(writes, ['a', data.join('')])
})

it('preserves order and keeps queued batches separate from the in-flight write', async () => {
    const { promise: blocked, resolve: release } = Promise.withResolvers()
    const writes: string[] = []
    const queue = new TerminalWriteQueue(async data => {
        writes.push(data)
        await blocked
    })
    const first = queue.enqueue('first')
    await Promise.resolve()
    const body = 'a'.repeat(32768)
    const second = queue.enqueue(body)
    const third = queue.enqueue('end')
    assert.notEqual(second, third)
    assert.equal(third, queue.enqueue('!'))
    await Promise.resolve()
    assert.deepEqual(writes, ['first'])
    release(undefined)
    await Promise.all([first, second, third])
    assert.deepEqual(writes, ['first', body, 'end!'])
})

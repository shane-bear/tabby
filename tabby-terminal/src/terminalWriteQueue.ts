// xterm can yield between writes, but not in the middle of a single chunk.
const MAX_BATCH_LENGTH = 32 * 1024

export class TerminalWriteQueue {
    private pending?: { data: string }
    private tail = Promise.resolve()

    constructor (private write: (data: string) => Promise<void>) { }

    enqueue (data: string): Promise<void> {
        if (this.pending && this.pending.data.length + data.length <= MAX_BATCH_LENGTH) {
            this.pending.data += data
            return this.tail
        }
        const batch = { data }
        this.pending = batch
        this.tail = this.tail.then(() => {
            if (this.pending === batch) {
                this.pending = undefined
            }
            return this.write(batch.data)
        })
        return this.tail
    }
}

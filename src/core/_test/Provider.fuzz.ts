import { EventEmitter } from 'node:events'
import { fc } from '@fast-check/vitest'
import { Provider } from 'ox'
import { describe, expect, test } from 'vp/test'

import { numRuns } from '../../../test/fuzz/numRuns.js'

describe('Provider.createEmitter', () => {
  test('behavior: delivers events like node:events', () => {
    // EIP-1193 asks for `on`/`removeListener` "per the Node.js EventEmitter
    // API". Run random programs on both, including listeners that add or
    // remove listeners while an event is being emitted, and compare who is
    // called with what, in order. Two known differences of eventemitter3 are
    // left out: removing a function registered twice removes both, and a
    // listener that emits its own event again runs a pending `once` listener
    // twice.
    const event = fc.constantFrom('accountsChanged', 'chainChanged')
    const register = fc.oneof(
      fc.record({ index: fc.nat(), type: fc.constant('off') }),
      fc.record({ event, type: fc.constantFrom('on', 'once') }),
    )
    const command = fc.oneof(
      fc.record({ event, payload: fc.nat(9), type: fc.constant('emit') }),
      register,
      fc.record({
        event,
        // What the listener does each time it is called.
        effect: register,
        type: fc.constantFrom('on', 'once'),
      }),
    )
    type Command = {
      event?: string
      index?: number
      payload?: number
      effect?: Command
      type: string
    }

    const run = (emitter: EventEmitter) => {
      const log: string[] = []
      const listeners: [string, (payload: number) => void][] = []
      const act = (command: Command) => {
        const { effect, event, index, payload, type } = command
        if (type === 'emit') emitter.emit(event!, payload)
        else if (type === 'off') {
          const entry = listeners[index! % Math.max(listeners.length, 1)]
          if (entry) emitter.removeListener(...entry)
        } else {
          const id = listeners.length
          const fn = (payload: number) => {
            log.push(`${id}:${payload}`)
            if (effect) act(effect)
          }
          listeners.push([event!, fn])
          if (type === 'on') emitter.on(event!, fn)
          else emitter.once(event!, fn)
        }
      }
      return (commands: readonly Command[]) => {
        for (const command of commands) act(command)
        return {
          counts: ['accountsChanged', 'chainChanged'].map((event) =>
            emitter.listenerCount(event),
          ),
          log,
        }
      }
    }

    fc.assert(
      fc.property(fc.array(command, { maxLength: 30 }), (commands) => {
        const ox = run(Provider.createEmitter() as never)(commands)
        expect(ox).toEqual(run(new EventEmitter())(commands))
      }),
      { numRuns },
    )
  })
})

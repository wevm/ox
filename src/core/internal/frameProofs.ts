import * as Hex from '../Hex.js'

/**
 * Splits frames into their leading proof frames (mode 3) and the rest, reading each frame's hex mode.
 * @internal
 */
export function split<frame>(
  frames: readonly frame[],
  mode: (frame: frame) => unknown,
): readonly [proofs: frame[], frames: frame[]] {
  const index = frames.findIndex((frame) => {
    const value = mode(frame)
    return (
      typeof value !== 'string' ||
      !Hex.validate(value) ||
      value === '0x' ||
      Hex.toNumber(value as Hex.Hex) !== 3
    )
  })
  const count = index === -1 ? frames.length : index
  return [frames.slice(0, count), frames.slice(count)]
}

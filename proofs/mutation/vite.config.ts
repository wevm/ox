import { join } from 'node:path'
import { defineConfig } from 'vp'

const root = join(import.meta.dirname, '../..')

/**
 * Runs only the conformance suites, the vectors from the Lean models and the
 * upstream fixtures, so the mutation score measures how much of a module they
 * pin down on their own. `MUTATION_TESTS` overrides the file list.
 */
export default defineConfig({
  test: {
    alias: { ox: join(root, 'src') },
    include: (
      process.env.MUTATION_TESTS ??
      'src/core/_test/Rlp.vectors.test.ts,src/core/_test/Rlp.lean.vectors.test.ts'
    ).split(','),
    root,
    setupFiles: [join(root, 'test/setup.ts')],
  },
})

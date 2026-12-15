import * as fs from 'node:fs'
import * as path from 'node:path'
import {
  Hash,
  Hex,
  TransactionEnvelope,
  TxEnvelopeEip1559,
  TxEnvelopeEip2930,
  TxEnvelopeEip4844,
  TxEnvelopeEip7702,
  TxEnvelopeLegacy,
} from 'ox'
import { describe, expect, test } from 'vp/test'

const vectors = JSON.parse(
  fs.readFileSync(
    path.join(
      import.meta.dirname,
      '../../../test/vectors/lean/tx-envelope.json',
    ),
    'utf8',
  ),
) as unknown

/**
 * Vectors from the Lean spec in `proofs/lean/OxProofs/Tx`. `encoded` is the
 * spec's encoding (`Tx.encode`, EIP-2718), `signingPreimage` the keccak input
 * of the signature (EIP-155, EIP-2930, EIP-1559, EIP-4844, EIP-7702), and
 * `decodes` the spec decoder's verdict (`decode`, after execution-specs
 * `decode_to`). `ox` is the verdict of the Lean model of Ox: the spec plus the
 * restrictions and relaxations named in `oxReason`.
 */

type Fields = Record<string, unknown>
type Vector = {
  canonical?: Hex.Hex
  decodes?: boolean
  encoded: Hex.Hex
  fields?: Fields
  kind: 'invalid' | 'network' | 'signed' | 'unsigned'
  name: string
  ox?: 'accept' | 'reject'
  oxReason?: string
  sidecars?: { blobs: number; cellProofs: Hex.Hex[]; commitments: Hex.Hex[] }
  sigValid?: boolean
  signature?: Record<string, string>
  signingPreimage?: Hex.Hex
  type?: TransactionEnvelope.Type
}

const all = vectors as readonly Vector[]
const byKind = (kind: Vector['kind']) => all.filter((v) => v.kind === kind)

const numeric = new Set([
  'chainId',
  'gas',
  'gasPrice',
  'maxFeePerBlobGas',
  'maxFeePerGas',
  'maxPriorityFeePerGas',
  'nonce',
  'value',
])

type Authorization = {
  address: Hex.Hex
  chainId: string
  nonce: string
  r: string
  s: string
  yParity: string
}

const word = (value: string) => Hex.fromNumber(BigInt(value), { size: 32 })

/** Builds the Ox envelope a vector describes. */
function build(vector: Vector, signed: boolean) {
  const fields: Record<string, unknown> = {}
  for (const [key, value] of Object.entries(vector.fields!)) {
    if (key === 'chainId') fields.chainId = Number(value)
    else if (numeric.has(key)) fields[key] = BigInt(value as string)
    else if (key === 'to' || key === 'data') {
      if (value !== '0x') fields[key] = value
    } else if (key === 'accessList') {
      if ((value as unknown[]).length > 0) fields.accessList = value
    } else if (key === 'authorizationList')
      fields.authorizationList = (value as Authorization[]).map((a) => ({
        address: a.address,
        chainId: Number(a.chainId),
        nonce: BigInt(a.nonce),
        r: word(a.r),
        s: word(a.s),
        yParity: Number(a.yParity),
      }))
    else fields[key] = value
  }
  const signature = vector.signature!
  if (signed && vector.type === 'legacy')
    Object.assign(fields, {
      r: word(signature.r!),
      s: word(signature.s!),
      v: Number(signature.v),
    })
  else if (signed)
    Object.assign(fields, {
      r: word(signature.r!),
      s: word(signature.s!),
      yParity: Number(signature.yParity),
    })
  if (vector.type === 'legacy') return TxEnvelopeLegacy.from(fields as never)
  if (vector.type === 'eip2930') return TxEnvelopeEip2930.from(fields as never)
  if (vector.type === 'eip1559') return TxEnvelopeEip1559.from(fields as never)
  if (vector.type === 'eip4844') return TxEnvelopeEip4844.from(fields as never)
  return TxEnvelopeEip7702.from(fields as never)
}

/** The fields of a decoded Ox envelope, in the vector's shape. */
function fieldsOf(envelope: Record<string, any>, expected: Fields) {
  const out: Record<string, unknown> = {}
  for (const key of Object.keys(expected)) {
    const value = envelope[key]
    if (numeric.has(key)) out[key] = String(value ?? 0)
    else if (key === 'to' || key === 'data') out[key] = value ?? '0x'
    else if (key === 'accessList') out[key] = value ?? []
    else if (key === 'authorizationList')
      out[key] = (value as any[]).map((a) => ({
        address: a.address,
        chainId: String(a.chainId),
        nonce: String(a.nonce),
        r: String(BigInt(a.r)),
        s: String(BigInt(a.s)),
        yParity: String(a.yParity),
      }))
    else out[key] = value
  }
  return out
}

function signatureOf(envelope: Record<string, any>, type: string) {
  return {
    r: String(BigInt(envelope.r)),
    s: String(BigInt(envelope.s)),
    ...(type === 'legacy'
      ? { v: String(envelope.v) }
      : { yParity: String(envelope.yParity) }),
  }
}

describe('deserialize', () => {
  test('decodes every signed vector the Ox model accepts to its fields', () => {
    const accepted = byKind('signed').filter((v) => v.ox === 'accept')
    expect(accepted.length).toBeGreaterThan(20)
    for (const vector of accepted) {
      expect(vector.decodes, vector.name).toBe(true)
      const envelope = TransactionEnvelope.deserialize(vector.encoded) as never
      expect(fieldsOf(envelope, vector.fields!), vector.name).toEqual(
        vector.fields,
      )
      expect(signatureOf(envelope, vector.type!), vector.name).toEqual(
        vector.signature,
      )
      expect(TransactionEnvelope.serialize(envelope), vector.name).toBe(
        vector.encoded,
      )
    }
  })

  test('rejects every signed vector the Ox model rejects', () => {
    const rejected = byKind('signed').filter((v) => v.ox === 'reject')
    expect(rejected.length).toBeGreaterThan(10)
    for (const vector of rejected)
      expect(
        () => TransactionEnvelope.deserialize(vector.encoded),
        vector.name,
      ).toThrow()
  })

  test('rejects every encoding the spec rejects, except named relaxations', () => {
    const invalid = byKind('invalid')
    expect(invalid.length).toBeGreaterThan(100)
    for (const vector of invalid) {
      expect(vector.decodes, vector.name).toBe(false)
      if (vector.ox === 'reject')
        expect(
          () => TransactionEnvelope.deserialize(vector.encoded),
          vector.name,
        ).toThrow()
      else
        expect(
          () => TransactionEnvelope.deserialize(vector.encoded),
          `${vector.name} (${vector.oxReason})`,
        ).not.toThrow()
    }
  })

  test('reads unsigned envelopes back', () => {
    for (const vector of byKind('unsigned')) {
      const envelope = TransactionEnvelope.deserialize(vector.encoded) as never
      expect(TransactionEnvelope.serialize(envelope), vector.name).toBe(
        vector.encoded,
      )
    }
  })

  test('reads the EIP-7594 network form', () => {
    const [vector] = byKind('network')
    expect(vector!.decodes).toBe(true)
    const envelope = TxEnvelopeEip4844.deserialize(vector!.encoded as never)
    expect(fieldsOf(envelope, vector!.fields!)).toEqual(vector!.fields)
    expect(signatureOf(envelope, 'eip4844')).toEqual(vector!.signature)
    expect(envelope.sidecars!.blobs.length).toBe(vector!.sidecars!.blobs)
    expect(envelope.sidecars!.commitments).toEqual(
      vector!.sidecars!.commitments,
    )
    expect(envelope.sidecars!.cellProofs).toEqual(vector!.sidecars!.cellProofs)
    expect(TxEnvelopeEip4844.serialize(envelope)).toBe(vector!.encoded)
    expect(TxEnvelopeEip4844.hash(envelope as never)).toBe(
      Hash.keccak256(vector!.canonical!),
    )
  })
})

describe('serialize', () => {
  test('writes every accepted signed vector as the spec encodes it', () => {
    for (const vector of byKind('signed').filter((v) => v.ox === 'accept'))
      expect(
        TransactionEnvelope.serialize(build(vector, true) as never),
        vector.name,
      ).toBe(vector.encoded)
  })

  test('refuses to write a signed vector the spec cannot decode', () => {
    const undecodable = byKind('signed').filter((v) => v.decodes === false)
    expect(undecodable.length).toBeGreaterThan(0)
    for (const vector of undecodable) {
      expect(vector.ox, vector.name).toBe('reject')
      expect(
        () => TransactionEnvelope.serialize(build(vector, true) as never),
        vector.name,
      ).toThrow()
    }
  })

  test('writes an unsigned envelope as its signing preimage', () => {
    for (const vector of byKind('unsigned'))
      expect(
        TransactionEnvelope.serialize(build(vector, false) as never),
        vector.name,
      ).toBe(vector.encoded)
  })

  test('writes the EIP-7594 network form', () => {
    const [vector] = byKind('network')
    const envelope = build(vector!, true)
    const blob = Hex.fromBytes(new Uint8Array(131072))
    expect(
      TxEnvelopeEip4844.serialize(envelope as never, {
        sidecars: {
          blobs: Array.from({ length: vector!.sidecars!.blobs }, () => blob),
          cellProofs: vector!.sidecars!.cellProofs,
          commitments: vector!.sidecars!.commitments,
        },
      }),
    ).toBe(vector!.encoded)
  })
})

describe('hash', () => {
  test('is the keccak of the spec encoding', () => {
    for (const vector of byKind('signed').filter((v) => v.ox === 'accept'))
      expect(
        TransactionEnvelope.hash(build(vector, true) as never),
        vector.name,
      ).toBe(Hash.keccak256(vector.encoded))
  })
})

describe('getSignPayload', () => {
  test('is the keccak of the spec signing preimage', () => {
    let count = 0
    for (const vector of byKind('signed').filter((v) => v.ox === 'accept')) {
      if (!vector.signingPreimage) continue
      count++
      expect(
        TransactionEnvelope.getSignPayload(build(vector, true) as never),
        vector.name,
      ).toBe(Hash.keccak256(vector.signingPreimage))
    }
    // A legacy envelope whose chain ID is only carried by an EIP-155 `v`.
    for (const vector of byKind('signed').filter(
      (v) => v.ox === 'accept' && v.type === 'legacy' && v.fields!.chainId,
    )) {
      count++
      const { chainId: _, ...envelope } = build(vector, true) as never as {
        chainId: number
      }
      expect(
        TransactionEnvelope.getSignPayload(envelope as never),
        `${vector.name} (chain ID from v)`,
      ).toBe(Hash.keccak256(vector.signingPreimage!))
    }
    for (const vector of byKind('unsigned')) {
      count++
      expect(
        TransactionEnvelope.getSignPayload(build(vector, false) as never),
        vector.name,
      ).toBe(Hash.keccak256(vector.encoded))
    }
    expect(count).toBeGreaterThan(25)
  })
})

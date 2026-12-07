import { Address, Hash, Hex, P256 } from 'ox'
import {
  AccountConfig,
  KeyAuthorization,
  AccountOperation,
  SignatureEnvelope,
  TxEnvelopeTempo,
} from 'ox/tempo'
import { describe, expect, test } from 'vp/test'

const owners = [1n, 2n, 3n]
  .map((value, index) => {
    const privateKey = `0x${value.toString(16).padStart(64, '0')}` as const
    const publicKey = P256.getPublicKey({
      privateKey,
    })
    return {
      address: Address.fromPublicKey(publicKey),
      privateKey,
      publicKey,
      signature: {
        prehash: false,
        publicKey,
        signature: {
          r: `0x${(index * 2 + 1).toString(16).padStart(64, '0')}`,
          s: `0x${(index * 2 + 2).toString(16).padStart(64, '0')}`,
        },
        type: 'p256',
      },
    } as const
  })
  .sort((a, b) => a.address.localeCompare(b.address))
const owner_1 = owners[0]!.address
const owner_2 = owners[1]!.address
const config = AccountConfig.from({
  owners: [
    { owner: owner_1, weight: 1 },
    { owner: owner_2, weight: 1 },
  ],
  threshold: 2,
})
const currentConfig = AccountConfig.from({ ...config, version: 1n })
const account = AccountConfig.getAddress(config)
const ownerSignature_1 = owners[0]!.signature
const approval_1 = SignatureEnvelope.serialize(ownerSignature_1)
const approval_2 = SignatureEnvelope.serialize(owners[1]!.signature)
const approval_3 = SignatureEnvelope.serialize(owners[2]!.signature)
const transaction = TxEnvelopeTempo.serialize(
  TxEnvelopeTempo.from({
    calls: [{ data: '0x1234', to: owner_1 }],
    chainId: 4217,
  }),
)
const transactionHash = `0x${'aa'.repeat(32)}` as const
const submissionId = `0x${'bb'.repeat(32)}` as const
const keyAuthorization = KeyAuthorization.serialize(
  KeyAuthorization.from({
    account,
    address: '0x3333333333333333333333333333333333333333',
    chainId: 4217n,
    expiry: 1_800_000_000,
    isAdmin: false,
    type: 'secp256k1',
  }),
)

const transactionHash_ = AccountConfig.getSignPayload({
  account,
  config: currentConfig,
  payload: TxEnvelopeTempo.getSignPayload(
    TxEnvelopeTempo.deserialize(transaction),
  ),
})
const keyAuthorizationHash = AccountConfig.getSignPayload({
  account,
  config: currentConfig,
  payload: KeyAuthorization.getSignPayload(
    KeyAuthorization.deserialize(keyAuthorization),
  ),
})

const base = {
  account,
  approvals: [approval_1],
  config: currentConfig,
  createdAt: 1,
  signatureCount: 1,
  threshold: 2,
  updatedAt: 2,
  weight: 1,
} as const

const transactionPending = {
  ...base,
  hash: transactionHash_,
  status: 'pending',
  transaction,
  type: 'transaction',
} as const

const keyAuthorizationPending = {
  ...base,
  hash: keyAuthorizationHash,
  keyAuthorization,
  status: 'pending',
  type: 'keyAuthorization',
} as const

function signApproval(
  owner: (typeof owners)[number],
  hash: `0x${string}`,
  extraEntropy: false | `0x${string}` = false,
) {
  return SignatureEnvelope.serialize({
    prehash: false,
    publicKey: owner.publicKey,
    signature: P256.sign({
      extraEntropy,
      payload: hash,
      privateKey: owner.privateKey,
    }),
    type: 'p256',
  })
}

function approvalAddresses(
  approvals: readonly `0x${string}`[],
  hash: `0x${string}`,
) {
  return approvals.map((approval) =>
    SignatureEnvelope.extractAddress({
      payload: hash,
      signature: SignatureEnvelope.deserialize(approval),
    }),
  )
}

describe('getHash', () => {
  test('transaction and key authorization', () => {
    expect({
      keyAuthorization: AccountOperation.getHash({
        account,
        config: currentConfig,
        keyAuthorization,
        type: 'keyAuthorization',
      }),
      transaction: AccountOperation.getHash({
        account,
        config: currentConfig,
        transaction,
        type: 'transaction',
      }),
    }).toMatchInlineSnapshot(`
      {
        "keyAuthorization": "0x5e8fa6d31c6e604cdac971bdd0a10b825cbb039c76ee399a6d6f619957032de4",
        "transaction": "0x4f312a4616f3f96375e6bd4c20f992694408a8c804429140068aee31bd0b0eaf",
      }
    `)
  })
})

describe('selectApprovals', () => {
  test('selects a deterministic weighted quorum', async () => {
    const config = AccountConfig.from({
      owners: [
        { owner: owners[0]!.address, weight: 2 },
        { owner: owners[1]!.address, weight: 1 },
        { owner: owners[2]!.address, weight: 1 },
      ],
      threshold: 3,
    })
    const account = AccountConfig.getAddress(config)
    const hash = AccountOperation.getHash({
      account,
      config: { ...config, version: 1n },
      transaction,
      type: 'transaction',
    })
    const approvals = owners.map((owner) => signApproval(owner, hash))
    const alternate = signApproval(owners[0]!, hash, `0x${'01'.repeat(32)}`)
    const selection = await AccountOperation.selectApprovals({
      account,
      approvals: [
        approvals[2]!,
        approvals[0]!,
        approvals[1]!,
        alternate,
        approvals[0]!,
      ],
      config,
      hash,
    })
    const reversed = await AccountOperation.selectApprovals({
      account,
      approvals: [
        approvals[0]!,
        alternate,
        approvals[1]!,
        approvals[0]!,
        approvals[2]!,
      ],
      config,
      hash,
    })

    expect(reversed).toStrictEqual(selection)
    expect({
      ...selection,
      approvals: approvalAddresses(selection.approvals, hash),
      selectedApprovals: approvalAddresses(selection.selectedApprovals, hash),
    }).toMatchInlineSnapshot(`
      {
        "approvals": [
          "0x07e1ed8ea0e9601e5546b0a03aed683df3601407",
          "0x288f0cd85005f34168f731a468aef268c2f9456f",
          "0xd3a9f047ad43d7e2e4e7e491f1fe2e657a2651b6",
        ],
        "selectedApprovals": [
          "0x07e1ed8ea0e9601e5546b0a03aed683df3601407",
          "0x288f0cd85005f34168f731a468aef268c2f9456f",
        ],
        "signatureCount": 2,
        "threshold": 3,
        "weight": 3,
      }
    `)
  })
  test('accepts an explicit derived account', async () => {
    const selected = await AccountOperation.selectApprovals({
      account,
      approvals: [],
      config,
      hash: transactionHash_,
    })
    expect(selected.weight).toMatchInlineSnapshot(`0`)
  })
  test('rejects keychain and configurable owner approvals', async () => {
    for (const signature of [
      SignatureEnvelope.from({
        inner: ownerSignature_1,
        type: 'keychain',
        userAddress: account,
        version: 'v2',
      }),
      SignatureEnvelope.from({
        account,
        config,
        signatures: [ownerSignature_1],
      }),
    ])
      await expect(
        AccountOperation.selectApprovals({
          account,
          approvals: [SignatureEnvelope.serialize(signature)],
          config,
          hash: transactionHash_,
        }),
      ).rejects.toThrowErrorMatchingInlineSnapshot(
        `[AccountOperation.InvalidApprovalError: Invalid operation approval: only primitive signatures can approve an account operation.]`,
      )
  })

  test('rejects invalid and non-owner approvals', async () => {
    const hash = AccountOperation.getHash({
      account,
      config: currentConfig,
      transaction,
      type: 'transaction',
    })
    const invalid = signApproval(
      owners[0]!,
      `0x${'ff'.repeat(32)}` as `0x${string}`,
    )
    const nonOwner = signApproval(owners[2]!, hash)

    await expect(
      AccountOperation.selectApprovals({
        account,
        approvals: [invalid],
        config,
        hash,
      }),
    ).rejects.toThrowErrorMatchingInlineSnapshot(
      `[AccountOperation.InvalidApprovalError: Invalid operation approval: signature from owner 0x07e1ed8ea0e9601e5546b0a03aed683df3601407 is invalid.]`,
    )
    await expect(
      AccountOperation.selectApprovals({
        account,
        approvals: [nonOwner],
        config,
        hash,
      }),
    ).rejects.toThrowErrorMatchingInlineSnapshot(
      `[AccountOperation.InvalidApprovalError: Invalid operation approval: signature is from non-owner 0xd3a9f047ad43d7e2e4e7e491f1fe2e657a2651b6.]`,
    )
  })
  test('error: rejects SLH-DSA approvals without operation bytes', async () => {
    const publicKey = Hex.padLeft('0x01', 32)
    const owner = SignatureEnvelope.deriveSlhDsa128Address(publicKey)
    const config = AccountConfig.from({
      owners: [{ owner, weight: 1 }],
      threshold: 1,
    })
    const account = AccountConfig.getAddress(config)
    const hash = AccountOperation.getHash({
      account,
      config,
      transaction,
      type: 'transaction',
    })
    const approval = SignatureEnvelope.serialize({
      publicKey,
      signature: Hex.padLeft('0x', 7856),
      type: 'slhDsa128',
    })

    await expect(
      AccountOperation.selectApprovals({
        account,
        approvals: [approval],
        config,
        hash,
      }),
    ).rejects.toThrowErrorMatchingInlineSnapshot(
      `[AccountOperation.InvalidApprovalError: Invalid operation approval: SLH-DSA approvals require operation signing bytes (transaction, keyAuthorization or message).]`,
    )
  })
})

describe('serializeKeyAuthorization', () => {
  test('current and initial authorizations', async () => {
    const results = []
    for (const applicableConfig of [currentConfig, config]) {
      const hash = AccountOperation.getHash({
        account,
        config: applicableConfig,
        keyAuthorization,
        type: 'keyAuthorization',
      })
      const selection = await AccountOperation.selectApprovals({
        account,
        approvals: [
          signApproval(owners[1]!, hash),
          signApproval(owners[0]!, hash),
        ],
        config: applicableConfig,
        hash,
      })
      const serialized = AccountOperation.serializeKeyAuthorization(
        keyAuthorization,
        {
          account,
          approvals: selection.selectedApprovals,
          config: applicableConfig,
        },
      )
      const value = KeyAuthorization.deserialize(serialized)
      results.push({
        account:
          value.signature?.type === 'configurable'
            ? value.signature.account
            : undefined,
        hash: Hash.keccak256(serialized),
        signatureCount:
          value.signature?.type === 'configurable'
            ? value.signature.signatures.length
            : 0,
        version:
          value.signature?.type === 'configurable'
            ? value.signature.config.version
            : undefined,
      })
    }

    expect(results).toMatchInlineSnapshot(`
      [
        {
          "account": "0xb3cc0b31026c7a54a9c45e468c674722c3c5b3b5",
          "hash": "0xa12b482453a90d0be6ec0c85e9871d47c322278e2e623191196a974aef52cafd",
          "signatureCount": 2,
          "version": 1n,
        },
        {
          "account": "0xb3cc0b31026c7a54a9c45e468c674722c3c5b3b5",
          "hash": "0x65666f84fa858423447d9eb84e4ad8e36ea483b358cfb935103f14912db0de93",
          "signatureCount": 2,
          "version": 0n,
        },
      ]
    `)
  })

  test('rejects a signed authorization', async () => {
    const selection = await AccountOperation.selectApprovals({
      account,
      approvals: [
        signApproval(owners[0]!, keyAuthorizationHash),
        signApproval(owners[1]!, keyAuthorizationHash),
      ],
      config: currentConfig,
      hash: keyAuthorizationHash,
    })
    const signed = AccountOperation.serializeKeyAuthorization(
      keyAuthorization,
      {
        account,
        approvals: selection.selectedApprovals,
        config: currentConfig,
      },
    )

    expect(() =>
      AccountOperation.serializeKeyAuthorization(signed, {
        account,
        approvals: selection.selectedApprovals,
        config: currentConfig,
      }),
    ).toThrowErrorMatchingInlineSnapshot(
      `[AccountOperation.InvalidOperationError: Invalid account operation: keyAuthorization must not contain a signature.]`,
    )
  })
})

describe('serializeTransaction', () => {
  test('access key transactions', async () => {
    const userAddress = '0x4444444444444444444444444444444444444444'
    const results = []
    for (const transaction_ of [
      transaction,
      TxEnvelopeTempo.serialize(TxEnvelopeTempo.deserialize(transaction), {
        format: 'feePayer',
        sender: userAddress,
      }),
    ]) {
      const hash = AccountOperation.getHash({
        account,
        config: currentConfig,
        transaction: transaction_,
        type: 'transaction',
        userAddress,
      })
      const selection = await AccountOperation.selectApprovals({
        account,
        approvals: [
          signApproval(owners[0]!, hash),
          signApproval(owners[1]!, hash),
        ],
        config: currentConfig,
        hash,
      })
      const operation = AccountOperation.from({
        account,
        approvals: selection.approvals,
        config: currentConfig,
        createdAt: 1,
        hash,
        signatureCount: selection.signatureCount,
        status: 'pending',
        threshold: selection.threshold,
        transaction: transaction_,
        type: 'transaction',
        updatedAt: 1,
        userAddress,
        weight: selection.weight,
      })
      const value = TxEnvelopeTempo.deserialize(
        AccountOperation.serializeTransaction(operation, {
          approvals: selection.selectedApprovals,
        }),
      )
      const { signature } = value
      if (signature?.type !== 'keychain') throw new Error('expected keychain')
      results.push({
        from: value.from,
        innerAccount:
          signature.inner.type === 'configurable'
            ? signature.inner.account
            : undefined,
        userAddress: signature.userAddress,
        version: signature.version,
      })
    }

    expect(results).toMatchInlineSnapshot(`
      [
        {
          "from": "0x4444444444444444444444444444444444444444",
          "innerAccount": "0xb3cc0b31026c7a54a9c45e468c674722c3c5b3b5",
          "userAddress": "0x4444444444444444444444444444444444444444",
          "version": "v2",
        },
        {
          "from": "0x4444444444444444444444444444444444444444",
          "innerAccount": "0xb3cc0b31026c7a54a9c45e468c674722c3c5b3b5",
          "userAddress": "0x4444444444444444444444444444444444444444",
          "version": "v2",
        },
      ]
    `)
  })

  test('current and initial transactions', async () => {
    const results = []
    for (const applicableConfig of [currentConfig, config]) {
      const hash = AccountOperation.getHash({
        account,
        config: applicableConfig,
        transaction,
        type: 'transaction',
      })
      const selection = await AccountOperation.selectApprovals({
        account,
        approvals: [
          signApproval(owners[1]!, hash),
          signApproval(owners[0]!, hash),
        ],
        config: applicableConfig,
        hash,
      })
      const operation = AccountOperation.from({
        account,
        approvals: selection.approvals,
        config: applicableConfig,
        createdAt: 1,
        hash,
        signatureCount: selection.signatureCount,
        status: 'pending',
        threshold: selection.threshold,
        transaction,
        type: 'transaction',
        updatedAt: 1,
        weight: selection.weight,
      })
      const serialized = AccountOperation.serializeTransaction(operation, {
        approvals: selection.selectedApprovals,
      })
      const value = TxEnvelopeTempo.deserialize(serialized)
      results.push({
        account: value.signature?.account,
        version:
          value.signature?.type === 'configurable'
            ? value.signature.config.version
            : undefined,
        hash: Hash.keccak256(serialized),
        signatureCount:
          value.signature?.type === 'configurable'
            ? value.signature.signatures.length
            : 0,
        type: serialized.slice(0, 4),
      })
    }

    expect(results).toMatchInlineSnapshot(`
      [
        {
          "account": "0xb3cc0b31026c7a54a9c45e468c674722c3c5b3b5",
          "hash": "0x58d5d2655982d69e28c791189c23056344a2b7a166a893988a4b9be228b73469",
          "signatureCount": 2,
          "type": "0x76",
          "version": 1n,
        },
        {
          "account": "0xb3cc0b31026c7a54a9c45e468c674722c3c5b3b5",
          "hash": "0xb3e7bcc63f69d80a954c2e4a5ba186903012686ea31bd049465f6c1e2308c046",
          "signatureCount": 2,
          "type": "0x76",
          "version": 0n,
        },
      ]
    `)
  })

  test('fee-payer transactions', async () => {
    const envelope = TxEnvelopeTempo.from({
      calls: [{ data: '0x1234', to: owner_1 }],
      chainId: 4217,
    })
    const transactions = [
      TxEnvelopeTempo.serialize(envelope, {
        format: 'feePayer',
        sender: account,
      }),
      TxEnvelopeTempo.serialize(
        {
          ...envelope,
          feePayerSignature: {
            r: `0x${'05'.padStart(64, '0')}`,
            s: `0x${'06'.padStart(64, '0')}`,
            yParity: 0,
          },
        },
        { format: 'feePayer' },
      ),
    ] as const
    const results = []
    for (const transaction of transactions) {
      const hash = AccountOperation.getHash({
        account,
        config: currentConfig,
        transaction,
        type: 'transaction',
      })
      const selection = await AccountOperation.selectApprovals({
        account,
        approvals: [
          signApproval(owners[0]!, hash),
          signApproval(owners[1]!, hash),
        ],
        config: currentConfig,
        hash,
      })
      const serialized = AccountOperation.serializeTransaction(
        AccountOperation.from({
          account,
          approvals: selection.approvals,
          config: currentConfig,
          createdAt: 1,
          hash,
          signatureCount: selection.signatureCount,
          status: 'pending',
          threshold: selection.threshold,
          transaction,
          type: 'transaction',
          updatedAt: 1,
          weight: selection.weight,
        }),
        { approvals: selection.selectedApprovals },
      )
      const value = TxEnvelopeTempo.deserialize(serialized)
      results.push({
        feePayerSignature: value.feePayerSignature,
        from: value.from,
        signatureCount:
          value.signature?.type === 'configurable'
            ? value.signature.signatures.length
            : 0,
        type: serialized.slice(0, 4),
      })
    }

    expect(results).toMatchInlineSnapshot(`
      [
        {
          "feePayerSignature": null,
          "from": "0xb3cc0b31026c7a54a9c45e468c674722c3c5b3b5",
          "signatureCount": 2,
          "type": "0x78",
        },
        {
          "feePayerSignature": {
            "r": "0x0000000000000000000000000000000000000000000000000000000000000005",
            "s": "0x0000000000000000000000000000000000000000000000000000000000000006",
            "yParity": 0,
          },
          "from": "0xb3cc0b31026c7a54a9c45e468c674722c3c5b3b5",
          "signatureCount": 2,
          "type": "0x78",
        },
      ]
    `)
  })

  test('rejects an approval not retained by the operation', async () => {
    const hash = AccountOperation.getHash({
      account,
      config: currentConfig,
      transaction,
      type: 'transaction',
    })
    const approval_1 = signApproval(owners[0]!, hash)
    const approval_2 = signApproval(owners[1]!, hash)
    const selection = await AccountOperation.selectApprovals({
      account,
      approvals: [approval_1],
      config: currentConfig,
      hash,
    })
    const operation = AccountOperation.from({
      account,
      approvals: selection.approvals,
      config: currentConfig,
      createdAt: 1,
      hash,
      signatureCount: selection.signatureCount,
      status: 'pending',
      threshold: selection.threshold,
      transaction,
      type: 'transaction',
      updatedAt: 1,
      weight: selection.weight,
    })

    expect(() =>
      AccountOperation.serializeTransaction(operation, {
        approvals: [approval_2],
      }),
    ).toThrowErrorMatchingInlineSnapshot(
      `[AccountOperation.InvalidOperationError: Invalid account operation: transaction signature is not a retained approval.]`,
    )
  })
})

describe('from', () => {
  test('error: access key transaction hash without userAddress', () => {
    const userAddress = '0x4444444444444444444444444444444444444444'
    const hash = AccountOperation.getHash({
      account,
      config: currentConfig,
      transaction,
      type: 'transaction',
      userAddress,
    })
    const base = {
      account,
      approvals: [],
      config: currentConfig,
      createdAt: 1,
      hash,
      signatureCount: 0,
      status: 'pending',
      threshold: 2,
      transaction,
      type: 'transaction',
      updatedAt: 1,
      weight: 0,
    } as const

    expect(() =>
      AccountOperation.from(base),
    ).toThrowErrorMatchingInlineSnapshot(
      `[AccountOperation.InvalidOperationError: Invalid account operation: hash does not match the operation payload.]`,
    )
    expect(() =>
      AccountOperation.from({ ...base, userAddress: account }),
    ).toThrowErrorMatchingInlineSnapshot(
      `[AccountOperation.InvalidOperationError: Invalid account operation: a configurable account cannot be its own access key.]`,
    )
    expect(AccountOperation.from({ ...base, userAddress }).userAddress).toBe(
      userAddress,
    )
  })

  test('transaction states', () => {
    const pending = AccountOperation.from(transactionPending)
    const submitting = AccountOperation.from({
      ...transactionPending,
      approvals: [approval_1, approval_2],
      expiresAt: 10,
      signatureCount: 2,
      status: 'submitting',
      submissionId,
      weight: 2,
    })
    const success = AccountOperation.from({
      ...transactionPending,
      approvals: [approval_1, approval_2],
      signatureCount: 2,
      status: 'success',
      transactionHash,
      weight: 2,
    })

    expect({ pending, submitting, success }).toMatchInlineSnapshot(`
      {
        "pending": {
          "account": "0xb3cc0b31026c7a54a9c45e468c674722c3c5b3b5",
          "approvals": [
            "0x01000000000000000000000000000000000000000000000000000000000000000500000000000000000000000000000000000000000000000000000000000000065ecbe4d1a6330a44c8f7ef951d4bf165e6c6b721efada985fb41661bc6e7fd6c8734640c4998ff7e374b06ce1a64a2ecd82ab036384fb83d9a79b127a27d503200",
          ],
          "config": {
            "owners": [
              {
                "owner": "0x07e1ed8ea0e9601e5546b0a03aed683df3601407",
                "weight": 1,
              },
              {
                "owner": "0x288f0cd85005f34168f731a468aef268c2f9456f",
                "weight": 1,
              },
            ],
            "salt": "0x0000000000000000000000000000000000000000000000000000000000000000",
            "threshold": 2,
            "version": 1n,
          },
          "createdAt": 1,
          "hash": "0x4f312a4616f3f96375e6bd4c20f992694408a8c804429140068aee31bd0b0eaf",
          "signatureCount": 1,
          "status": "pending",
          "threshold": 2,
          "transaction": "0x76e9821079808080dad99407e1ed8ea0e9601e5546b0a03aed683df360140780821234c0808080808080c0",
          "type": "transaction",
          "updatedAt": 2,
          "weight": 1,
        },
        "submitting": {
          "account": "0xb3cc0b31026c7a54a9c45e468c674722c3c5b3b5",
          "approvals": [
            "0x01000000000000000000000000000000000000000000000000000000000000000500000000000000000000000000000000000000000000000000000000000000065ecbe4d1a6330a44c8f7ef951d4bf165e6c6b721efada985fb41661bc6e7fd6c8734640c4998ff7e374b06ce1a64a2ecd82ab036384fb83d9a79b127a27d503200",
            "0x01000000000000000000000000000000000000000000000000000000000000000300000000000000000000000000000000000000000000000000000000000000047cf27b188d034f7e8a52380304b51ac3c08969e277f21b35a60b48fc4766997807775510db8ed040293d9ac69f7430dbba7dade63ce982299e04b79d227873d100",
          ],
          "config": {
            "owners": [
              {
                "owner": "0x07e1ed8ea0e9601e5546b0a03aed683df3601407",
                "weight": 1,
              },
              {
                "owner": "0x288f0cd85005f34168f731a468aef268c2f9456f",
                "weight": 1,
              },
            ],
            "salt": "0x0000000000000000000000000000000000000000000000000000000000000000",
            "threshold": 2,
            "version": 1n,
          },
          "createdAt": 1,
          "expiresAt": 10,
          "hash": "0x4f312a4616f3f96375e6bd4c20f992694408a8c804429140068aee31bd0b0eaf",
          "signatureCount": 2,
          "status": "submitting",
          "submissionId": "0xbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb",
          "threshold": 2,
          "transaction": "0x76e9821079808080dad99407e1ed8ea0e9601e5546b0a03aed683df360140780821234c0808080808080c0",
          "type": "transaction",
          "updatedAt": 2,
          "weight": 2,
        },
        "success": {
          "account": "0xb3cc0b31026c7a54a9c45e468c674722c3c5b3b5",
          "approvals": [
            "0x01000000000000000000000000000000000000000000000000000000000000000500000000000000000000000000000000000000000000000000000000000000065ecbe4d1a6330a44c8f7ef951d4bf165e6c6b721efada985fb41661bc6e7fd6c8734640c4998ff7e374b06ce1a64a2ecd82ab036384fb83d9a79b127a27d503200",
            "0x01000000000000000000000000000000000000000000000000000000000000000300000000000000000000000000000000000000000000000000000000000000047cf27b188d034f7e8a52380304b51ac3c08969e277f21b35a60b48fc4766997807775510db8ed040293d9ac69f7430dbba7dade63ce982299e04b79d227873d100",
          ],
          "config": {
            "owners": [
              {
                "owner": "0x07e1ed8ea0e9601e5546b0a03aed683df3601407",
                "weight": 1,
              },
              {
                "owner": "0x288f0cd85005f34168f731a468aef268c2f9456f",
                "weight": 1,
              },
            ],
            "salt": "0x0000000000000000000000000000000000000000000000000000000000000000",
            "threshold": 2,
            "version": 1n,
          },
          "createdAt": 1,
          "hash": "0x4f312a4616f3f96375e6bd4c20f992694408a8c804429140068aee31bd0b0eaf",
          "signatureCount": 2,
          "status": "success",
          "threshold": 2,
          "transaction": "0x76e9821079808080dad99407e1ed8ea0e9601e5546b0a03aed683df360140780821234c0808080808080c0",
          "transactionHash": "0xaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa",
          "type": "transaction",
          "updatedAt": 2,
          "weight": 2,
        },
      }
    `)
  })

  test('fee-payer transaction', () => {
    const transaction = TxEnvelopeTempo.serialize(
      TxEnvelopeTempo.from({
        calls: [{ data: '0x1234', to: owner_1 }],
        chainId: 4217,
      }),
      { format: 'feePayer', sender: account },
    )
    const operation = AccountOperation.from({
      ...transactionPending,
      hash: AccountConfig.getSignPayload({
        account,
        config: currentConfig,
        payload: TxEnvelopeTempo.getSignPayload(
          TxEnvelopeTempo.deserialize(
            Hex.concat(
              TxEnvelopeTempo.serializedType,
              Hex.slice(transaction, 1),
            ) as TxEnvelopeTempo.Serialized,
          ),
        ),
      }),
      transaction,
    })

    expect(operation).toMatchInlineSnapshot(
      {
        hash: expect.any(String),
        transaction: expect.stringMatching(/^0x78/),
      },
      `
      {
        "account": "0xb3cc0b31026c7a54a9c45e468c674722c3c5b3b5",
        "approvals": [
          "0x01000000000000000000000000000000000000000000000000000000000000000500000000000000000000000000000000000000000000000000000000000000065ecbe4d1a6330a44c8f7ef951d4bf165e6c6b721efada985fb41661bc6e7fd6c8734640c4998ff7e374b06ce1a64a2ecd82ab036384fb83d9a79b127a27d503200",
        ],
        "config": {
          "owners": [
            {
              "owner": "0x07e1ed8ea0e9601e5546b0a03aed683df3601407",
              "weight": 1,
            },
            {
              "owner": "0x288f0cd85005f34168f731a468aef268c2f9456f",
              "weight": 1,
            },
          ],
          "salt": "0x0000000000000000000000000000000000000000000000000000000000000000",
          "threshold": 2,
          "version": 1n,
        },
        "createdAt": 1,
        "hash": Any<String>,
        "signatureCount": 1,
        "status": "pending",
        "threshold": 2,
        "transaction": StringMatching /\\^0x78/,
        "type": "transaction",
        "updatedAt": 2,
        "weight": 1,
      }
    `,
    )
  })

  test('fee-payer-signed transaction', () => {
    const transaction = TxEnvelopeTempo.serialize(
      TxEnvelopeTempo.from({
        calls: [{ data: '0x1234', to: owner_1 }],
        chainId: 4217,
        feePayerSignature: {
          r: `0x${'05'.padStart(64, '0')}`,
          s: `0x${'06'.padStart(64, '0')}`,
          yParity: 0,
        },
      }),
      { format: 'feePayer' },
    )
    const operation = AccountOperation.from({
      ...transactionPending,
      hash: AccountConfig.getSignPayload({
        account,
        config: currentConfig,
        payload: TxEnvelopeTempo.getSignPayload(
          TxEnvelopeTempo.deserialize(
            Hex.concat(
              TxEnvelopeTempo.serializedType,
              Hex.slice(transaction, 1),
            ) as TxEnvelopeTempo.Serialized,
          ),
        ),
      }),
      transaction,
    })

    expect(operation.transaction).toBe(transaction)
  })

  test('initial transaction', () => {
    const operation = AccountOperation.from({
      ...transactionPending,
      config,
      hash: AccountConfig.getSignPayload({
        account,
        config,
        payload: TxEnvelopeTempo.getSignPayload(
          TxEnvelopeTempo.deserialize(transaction),
        ),
      }),
    })

    expect(operation).toMatchInlineSnapshot(
      {
        hash: expect.any(String),
        transaction: expect.any(String),
      },
      `
      {
        "account": "0xb3cc0b31026c7a54a9c45e468c674722c3c5b3b5",
        "approvals": [
          "0x01000000000000000000000000000000000000000000000000000000000000000500000000000000000000000000000000000000000000000000000000000000065ecbe4d1a6330a44c8f7ef951d4bf165e6c6b721efada985fb41661bc6e7fd6c8734640c4998ff7e374b06ce1a64a2ecd82ab036384fb83d9a79b127a27d503200",
        ],
        "config": {
          "owners": [
            {
              "owner": "0x07e1ed8ea0e9601e5546b0a03aed683df3601407",
              "weight": 1,
            },
            {
              "owner": "0x288f0cd85005f34168f731a468aef268c2f9456f",
              "weight": 1,
            },
          ],
          "salt": "0x0000000000000000000000000000000000000000000000000000000000000000",
          "threshold": 2,
          "version": 0n,
        },
        "createdAt": 1,
        "hash": Any<String>,
        "signatureCount": 1,
        "status": "pending",
        "threshold": 2,
        "transaction": Any<String>,
        "type": "transaction",
        "updatedAt": 2,
        "weight": 1,
      }
    `,
    )
  })

  test('key authorization states', () => {
    const pending = AccountOperation.from(keyAuthorizationPending)
    const authorization = KeyAuthorization.deserialize(keyAuthorization)
    const success = AccountOperation.from({
      ...keyAuthorizationPending,
      approvals: [approval_1, approval_2],
      keyAuthorization: KeyAuthorization.serialize(
        KeyAuthorization.from(authorization, {
          signature: {
            account,
            config: currentConfig,
            signatures: [ownerSignature_1, owners[1]!.signature],
            type: 'configurable',
          },
        }),
      ),
      signatureCount: 2,
      status: 'success',
      weight: 2,
    })

    expect({ pending, success }).toMatchInlineSnapshot(`
      {
        "pending": {
          "account": "0xb3cc0b31026c7a54a9c45e468c674722c3c5b3b5",
          "approvals": [
            "0x01000000000000000000000000000000000000000000000000000000000000000500000000000000000000000000000000000000000000000000000000000000065ecbe4d1a6330a44c8f7ef951d4bf165e6c6b721efada985fb41661bc6e7fd6c8734640c4998ff7e374b06ce1a64a2ecd82ab036384fb83d9a79b127a27d503200",
          ],
          "config": {
            "owners": [
              {
                "owner": "0x07e1ed8ea0e9601e5546b0a03aed683df3601407",
                "weight": 1,
              },
              {
                "owner": "0x288f0cd85005f34168f731a468aef268c2f9456f",
                "weight": 1,
              },
            ],
            "salt": "0x0000000000000000000000000000000000000000000000000000000000000000",
            "threshold": 2,
            "version": 1n,
          },
          "createdAt": 1,
          "hash": "0x5e8fa6d31c6e604cdac971bdd0a10b825cbb039c76ee399a6d6f619957032de4",
          "keyAuthorization": "0xf838f782107980943333333333333333333333333333333333333333846b49d2008080808094b3cc0b31026c7a54a9c45e468c674722c3c5b3b5",
          "signatureCount": 1,
          "status": "pending",
          "threshold": 2,
          "type": "keyAuthorization",
          "updatedAt": 2,
          "weight": 1,
        },
        "success": {
          "account": "0xb3cc0b31026c7a54a9c45e468c674722c3c5b3b5",
          "approvals": [
            "0x01000000000000000000000000000000000000000000000000000000000000000500000000000000000000000000000000000000000000000000000000000000065ecbe4d1a6330a44c8f7ef951d4bf165e6c6b721efada985fb41661bc6e7fd6c8734640c4998ff7e374b06ce1a64a2ecd82ab036384fb83d9a79b127a27d503200",
            "0x01000000000000000000000000000000000000000000000000000000000000000300000000000000000000000000000000000000000000000000000000000000047cf27b188d034f7e8a52380304b51ac3c08969e277f21b35a60b48fc4766997807775510db8ed040293d9ac69f7430dbba7dade63ce982299e04b79d227873d100",
          ],
          "config": {
            "owners": [
              {
                "owner": "0x07e1ed8ea0e9601e5546b0a03aed683df3601407",
                "weight": 1,
              },
              {
                "owner": "0x288f0cd85005f34168f731a468aef268c2f9456f",
                "weight": 1,
              },
            ],
            "salt": "0x0000000000000000000000000000000000000000000000000000000000000000",
            "threshold": 2,
            "version": 1n,
          },
          "createdAt": 1,
          "hash": "0x5e8fa6d31c6e604cdac971bdd0a10b825cbb039c76ee399a6d6f619957032de4",
          "keyAuthorization": "0xf901b3f782107980943333333333333333333333333333333333333333846b49d2008080808094b3cc0b31026c7a54a9c45e468c674722c3c5b3b5b9017805f9017494b3cc0b31026c7a54a9c45e468c674722c3c5b3b5f852a000000000000000000000000000000000000000000000000000000000000000000102eed69407e1ed8ea0e9601e5546b0a03aed683df360140701d694288f0cd85005f34168f731a468aef268c2f9456f01f90108b88201000000000000000000000000000000000000000000000000000000000000000500000000000000000000000000000000000000000000000000000000000000065ecbe4d1a6330a44c8f7ef951d4bf165e6c6b721efada985fb41661bc6e7fd6c8734640c4998ff7e374b06ce1a64a2ecd82ab036384fb83d9a79b127a27d503200b88201000000000000000000000000000000000000000000000000000000000000000300000000000000000000000000000000000000000000000000000000000000047cf27b188d034f7e8a52380304b51ac3c08969e277f21b35a60b48fc4766997807775510db8ed040293d9ac69f7430dbba7dade63ce982299e04b79d227873d100",
          "signatureCount": 2,
          "status": "success",
          "threshold": 2,
          "type": "keyAuthorization",
          "updatedAt": 2,
          "weight": 2,
        },
      }
    `)
  })

  test('initial key authorization', () => {
    const authorization = KeyAuthorization.deserialize(keyAuthorization)
    const keyAuthorization_ = KeyAuthorization.serialize(
      KeyAuthorization.from(authorization, {
        signature: {
          account,
          config,
          signatures: [ownerSignature_1, owners[1]!.signature],
          type: 'configurable',
        },
      }),
    )
    const operation = AccountOperation.from({
      ...keyAuthorizationPending,
      approvals: [approval_1, approval_2],
      config,
      hash: AccountConfig.getSignPayload({
        account,
        config,
        payload: KeyAuthorization.getSignPayload(authorization),
      }),
      keyAuthorization: keyAuthorization_,
      signatureCount: 2,
      status: 'success',
      weight: 2,
    })

    expect(operation).toMatchInlineSnapshot(
      {
        hash: expect.any(String),
        keyAuthorization: expect.any(String),
      },
      `
      {
        "account": "0xb3cc0b31026c7a54a9c45e468c674722c3c5b3b5",
        "approvals": [
          "0x01000000000000000000000000000000000000000000000000000000000000000500000000000000000000000000000000000000000000000000000000000000065ecbe4d1a6330a44c8f7ef951d4bf165e6c6b721efada985fb41661bc6e7fd6c8734640c4998ff7e374b06ce1a64a2ecd82ab036384fb83d9a79b127a27d503200",
          "0x01000000000000000000000000000000000000000000000000000000000000000300000000000000000000000000000000000000000000000000000000000000047cf27b188d034f7e8a52380304b51ac3c08969e277f21b35a60b48fc4766997807775510db8ed040293d9ac69f7430dbba7dade63ce982299e04b79d227873d100",
        ],
        "config": {
          "owners": [
            {
              "owner": "0x07e1ed8ea0e9601e5546b0a03aed683df3601407",
              "weight": 1,
            },
            {
              "owner": "0x288f0cd85005f34168f731a468aef268c2f9456f",
              "weight": 1,
            },
          ],
          "salt": "0x0000000000000000000000000000000000000000000000000000000000000000",
          "threshold": 2,
          "version": 0n,
        },
        "createdAt": 1,
        "hash": Any<String>,
        "keyAuthorization": Any<String>,
        "signatureCount": 2,
        "status": "success",
        "threshold": 2,
        "type": "keyAuthorization",
        "updatedAt": 2,
        "weight": 2,
      }
    `,
    )
  })
})

describe('RPC conversion', () => {
  test('round-trips transaction and key authorization operations', () => {
    const transactionRpc = AccountOperation.toRpc(transactionPending)
    const keyAuthorizationRpc = AccountOperation.toRpc(keyAuthorizationPending)

    expect(() =>
      JSON.stringify({ keyAuthorizationRpc, transactionRpc }),
    ).not.toThrow()
    expect({ keyAuthorizationRpc, transactionRpc }).toMatchInlineSnapshot(`
      {
        "keyAuthorizationRpc": {
          "account": "0xb3cc0b31026c7a54a9c45e468c674722c3c5b3b5",
          "approvals": [
            "0x01000000000000000000000000000000000000000000000000000000000000000500000000000000000000000000000000000000000000000000000000000000065ecbe4d1a6330a44c8f7ef951d4bf165e6c6b721efada985fb41661bc6e7fd6c8734640c4998ff7e374b06ce1a64a2ecd82ab036384fb83d9a79b127a27d503200",
          ],
          "config": {
            "owners": [
              {
                "owner": "0x07e1ed8ea0e9601e5546b0a03aed683df3601407",
                "weight": 1,
              },
              {
                "owner": "0x288f0cd85005f34168f731a468aef268c2f9456f",
                "weight": 1,
              },
            ],
            "salt": "0x0000000000000000000000000000000000000000000000000000000000000000",
            "threshold": 2,
            "version": "0x1",
          },
          "createdAt": 1,
          "hash": "0x5e8fa6d31c6e604cdac971bdd0a10b825cbb039c76ee399a6d6f619957032de4",
          "keyAuthorization": "0xf838f782107980943333333333333333333333333333333333333333846b49d2008080808094b3cc0b31026c7a54a9c45e468c674722c3c5b3b5",
          "signatureCount": 1,
          "status": "pending",
          "threshold": 2,
          "type": "keyAuthorization",
          "updatedAt": 2,
          "weight": 1,
        },
        "transactionRpc": {
          "account": "0xb3cc0b31026c7a54a9c45e468c674722c3c5b3b5",
          "approvals": [
            "0x01000000000000000000000000000000000000000000000000000000000000000500000000000000000000000000000000000000000000000000000000000000065ecbe4d1a6330a44c8f7ef951d4bf165e6c6b721efada985fb41661bc6e7fd6c8734640c4998ff7e374b06ce1a64a2ecd82ab036384fb83d9a79b127a27d503200",
          ],
          "config": {
            "owners": [
              {
                "owner": "0x07e1ed8ea0e9601e5546b0a03aed683df3601407",
                "weight": 1,
              },
              {
                "owner": "0x288f0cd85005f34168f731a468aef268c2f9456f",
                "weight": 1,
              },
            ],
            "salt": "0x0000000000000000000000000000000000000000000000000000000000000000",
            "threshold": 2,
            "version": "0x1",
          },
          "createdAt": 1,
          "hash": "0x4f312a4616f3f96375e6bd4c20f992694408a8c804429140068aee31bd0b0eaf",
          "signatureCount": 1,
          "status": "pending",
          "threshold": 2,
          "transaction": "0x76e9821079808080dad99407e1ed8ea0e9601e5546b0a03aed683df360140780821234c0808080808080c0",
          "type": "transaction",
          "updatedAt": 2,
          "weight": 1,
        },
      }
    `)
    expect(AccountOperation.fromRpc(transactionRpc)).toStrictEqual(
      AccountOperation.from(transactionPending),
    )
    expect(AccountOperation.fromRpc(keyAuthorizationRpc)).toStrictEqual(
      AccountOperation.from(keyAuthorizationPending),
    )
  })
})

describe('validation', () => {
  test.each([
    {
      name: 'mismatched hash',
      operation: { ...transactionPending, hash: transactionHash },
    },
    {
      name: 'outer transaction signature',
      operation: {
        ...transactionPending,
        transaction: TxEnvelopeTempo.serialize(
          TxEnvelopeTempo.deserialize(transaction),
          { signature: ownerSignature_1 },
        ),
      },
    },
    {
      name: 'pending transaction submission fields',
      operation: { ...transactionPending, submissionId },
    },
    {
      name: 'submitting transaction without lease',
      operation: { ...transactionPending, status: 'submitting', weight: 2 },
    },
    {
      name: 'successful transaction without hash',
      operation: { ...transactionPending, status: 'success', weight: 2 },
    },
    {
      name: 'signed pending key authorization',
      operation: {
        ...keyAuthorizationPending,
        keyAuthorization: KeyAuthorization.serialize(
          KeyAuthorization.from(
            KeyAuthorization.deserialize(keyAuthorization),
            {
              signature: ownerSignature_1,
            },
          ),
        ),
      },
    },
    {
      name: 'successful key authorization without quorum',
      operation: { ...keyAuthorizationPending, status: 'success' },
    },
    {
      name: 'pending key authorization with quorum',
      operation: {
        ...keyAuthorizationPending,
        approvals: [approval_1, approval_2],
        signatureCount: 2,
        weight: 2,
      },
    },
    {
      name: 'key authorization with transaction fields',
      operation: { ...keyAuthorizationPending, transaction },
    },
    {
      name: 'transaction with key authorization fields',
      operation: { ...transactionPending, keyAuthorization },
    },
    {
      name: 'selected signature without weight',
      operation: { ...transactionPending, weight: 0 },
    },
    {
      name: 'string config threshold',
      operation: {
        ...transactionPending,
        config: { ...config, threshold: '2' },
      },
    },
    {
      name: 'bigint config owner weight',
      operation: {
        ...transactionPending,
        config: {
          ...config,
          owners: config.owners.map((owner) => ({ ...owner, weight: 1n })),
        },
      },
    },
    {
      name: 'weight unreachable by the selected signature count',
      operation: { ...transactionPending, weight: 2 },
    },
    {
      name: 'weight unreachable by the retained owner approvals',
      operation: {
        ...transactionPending,
        config: AccountConfig.from({
          owners: [
            { owner: owner_1, weight: 1 },
            { owner: owner_2, weight: 2 },
          ],
          threshold: 2,
        }),
        weight: 2,
      },
    },
    {
      name: 'non-owner approval',
      operation: { ...transactionPending, approvals: [approval_3] },
    },
    {
      name: 'zero account',
      operation: {
        ...transactionPending,
        account: '0x0000000000000000000000000000000000000000',
        hash: AccountConfig.getSignPayload({
          account: '0x0000000000000000000000000000000000000000',
          config: currentConfig,
          payload: TxEnvelopeTempo.getSignPayload(
            TxEnvelopeTempo.deserialize(transaction),
          ),
        }),
      },
    },
    {
      name: 'non-hex transaction hash',
      operation: {
        ...transactionPending,
        approvals: [approval_1, approval_2],
        signatureCount: 2,
        status: 'success',
        transactionHash: `0x${'gg'.repeat(32)}`,
        weight: 2,
      },
    },
    {
      name: 'non-hex submission ID',
      operation: {
        ...transactionPending,
        approvals: [approval_1, approval_2],
        expiresAt: 10,
        signatureCount: 2,
        status: 'submitting',
        submissionId: `0x${'gg'.repeat(32)}`,
        weight: 2,
      },
    },
    {
      name: 'odd-length transaction hash',
      operation: {
        ...transactionPending,
        approvals: [approval_1, approval_2],
        signatureCount: 2,
        status: 'success',
        transactionHash: `0x${'a'.repeat(63)}`,
        weight: 2,
      },
    },
    {
      name: 'odd-length submission ID',
      operation: {
        ...transactionPending,
        approvals: [approval_1, approval_2],
        expiresAt: 10,
        signatureCount: 2,
        status: 'submitting',
        submissionId: `0x${'b'.repeat(63)}`,
        weight: 2,
      },
    },
    {
      name: 'keychain owner approval',
      operation: {
        ...transactionPending,
        approvals: [
          SignatureEnvelope.serialize({
            inner: ownerSignature_1,
            type: 'keychain',
            userAddress: owner_1,
          }),
        ],
      },
    },
    {
      name: 'nested non-owner approval',
      operation: {
        ...transactionPending,
        approvals: [
          SignatureEnvelope.serialize({
            account,
            config,
            signatures: [ownerSignature_1],
            type: 'configurable',
          }),
        ],
      },
    },
  ])('rejects $name', ({ operation }) => {
    expect(() =>
      AccountOperation.from(operation as AccountOperation.Operation),
    ).toThrowError(AccountOperation.InvalidOperationError)
  })
  test('accepts initial accounts validated by the chain', () => {
    const value = AccountOperation.from({
      ...transactionPending,
      config,
      hash: AccountOperation.getHash({
        account,
        config,
        transaction,
        type: 'transaction',
      }),
    })
    expect(value.account).toBe(account)
    expect(value.config).toEqual(config)
  })

  test('rejects noncanonical RPC quantities', () => {
    const operation = AccountOperation.toRpc(transactionPending)
    expect(() =>
      AccountOperation.fromRpc({
        ...operation,
        config: { ...operation.config, version: '0x01' },
      }),
    ).toThrowError(
      'Invalid account operation: config.version must use canonical quantity encoding.',
    )
  })

  test('rejects key authorization signatures absent from retained approvals', () => {
    const authorization = KeyAuthorization.deserialize(keyAuthorization)
    const operation = {
      ...keyAuthorizationPending,
      approvals: [approval_1, approval_2],
      keyAuthorization: KeyAuthorization.serialize(
        KeyAuthorization.from(authorization, {
          signature: {
            account,
            config: currentConfig,
            signatures: [ownerSignature_1, owners[2]!.signature],
            type: 'configurable',
          },
        }),
      ),
      signatureCount: 2,
      status: 'success',
      weight: 2,
    } as const

    expect(() => AccountOperation.from(operation)).toThrowError(
      'Invalid account operation: key authorization signature is not a retained approval.',
    )
  })

  test('rejects unordered key authorization approvals', () => {
    const authorization = KeyAuthorization.deserialize(keyAuthorization)
    const signatures = [
      ...SignatureEnvelope.sortApprovals({
        account,
        config: currentConfig,
        payload: KeyAuthorization.getSignPayload(authorization),
        signatures: [ownerSignature_1, owners[1]!.signature],
      }),
    ].reverse()
    const operation = {
      ...keyAuthorizationPending,
      approvals: [approval_1, approval_2],
      keyAuthorization: KeyAuthorization.serialize(
        KeyAuthorization.from(authorization, {
          signature: {
            account,
            config: currentConfig,
            signatures,
            type: 'configurable',
          },
        }),
      ),
      signatureCount: 2,
      status: 'success',
      weight: 2,
    } as const

    expect(() => AccountOperation.from(operation)).toThrowError(
      'Invalid account operation: key authorization approvals are not canonically ordered.',
    )
  })

  test('rejects duplicate key authorization approvals', () => {
    const authorization = KeyAuthorization.deserialize(keyAuthorization)
    const operation = {
      ...keyAuthorizationPending,
      approvals: [approval_1, approval_1],
      keyAuthorization: KeyAuthorization.serialize(
        KeyAuthorization.from(authorization, {
          signature: {
            account,
            config: currentConfig,
            signatures: [ownerSignature_1, ownerSignature_1],
            type: 'configurable',
          },
        }),
      ),
      signatureCount: 2,
      status: 'success',
      weight: 2,
    } as const

    expect(() => AccountOperation.from(operation)).toThrowError(
      'Invalid account operation: key authorization contains duplicate owner approvals.',
    )
  })

  test('accepts case-insensitive initial configs', () => {
    const config = AccountConfig.from({
      owners: [
        {
          owner: Address.checksum(owner_1),
          weight: 1,
        },
        {
          owner: Address.checksum(owner_2),
          weight: 1,
        },
      ],
      salt: `0x${'AB'.repeat(32)}`,
      threshold: 2,
    })
    const account = AccountConfig.getAddress(config)
    const authorization = KeyAuthorization.from({
      account,
      address: '0x3333333333333333333333333333333333333333',
      chainId: 4217n,
      expiry: 1_800_000_000,
      isAdmin: false,
      type: 'secp256k1',
    })
    const signatures = SignatureEnvelope.sortApprovals({
      account,
      config,
      payload: KeyAuthorization.getSignPayload(authorization),
      signatures: [ownerSignature_1, owners[1]!.signature],
    })
    const approvals = signatures.map((signature) =>
      SignatureEnvelope.serialize(signature),
    )

    const operation = AccountOperation.from({
      account,
      approvals,
      config,
      createdAt: 1,
      hash: AccountConfig.getSignPayload({
        account,
        config,
        payload: KeyAuthorization.getSignPayload(authorization),
      }),
      keyAuthorization: KeyAuthorization.serialize(
        KeyAuthorization.from(authorization, {
          signature: {
            account,
            config,
            signatures,
            type: 'configurable',
          },
        }),
      ),
      signatureCount: 2,
      status: 'success',
      threshold: 2,
      type: 'keyAuthorization',
      updatedAt: 2,
      weight: 2,
    })

    expect(operation.config).toStrictEqual(config)
  })
})

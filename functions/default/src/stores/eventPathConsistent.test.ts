import { beforeEach, describe, expect, it, vi } from 'vitest'

const queryGetMock = vi.fn()

function buildQueryChain() {
  const chain = {
    where() {
      return chain
    },
    limit() {
      return chain
    },
    withConverter() {
      return chain
    },
    get: queryGetMock,
  }
  return chain
}

vi.mock('firebase-admin/firestore', async (importOriginal) => ({
  ...(await importOriginal<typeof import('firebase-admin/firestore')>()),
  getFirestore: () => ({
    collectionGroup: (name: string) => {
      if (name !== 'events') {
        throw new Error(`unexpected collection group: ${name}`)
      }
      return buildQueryChain()
    },
  }),
}))

import { getPathConsistentEventsById } from './event.js'

/** communities/{parentCommunityId}/events/{docId} にある、保存値 community_id を持つ文書のスナップショット */
const eventDoc = (params: { root?: string; parentCommunityId: string; docId: string; communityId: string }) => ({
  id: params.docId,
  ref: {
    parent: {
      parent: { id: params.parentCommunityId, parent: { id: params.root ?? 'communities' } },
    },
  },
  data: () => ({ id: params.docId, community_id: params.communityId }),
})

beforeEach(() => {
  queryGetMock.mockReset()
})

describe('getPathConsistentEventsById（#2440 RC-1）', () => {
  it('パスと保存値が一致する文書だけを返す', async () => {
    queryGetMock.mockResolvedValue({
      docs: [
        // 本物のイベント
        eventDoc({ parentCommunityId: 'victim', docId: 'event-1', communityId: 'victim' }),
        // 攻撃者のコミュニティに置いた、別コミュニティを名乗る文書
        eventDoc({ parentCommunityId: 'attacker', docId: 'event-1', communityId: 'victim' }),
        // event_id だけを合わせた、ドキュメント ID が違う文書
        eventDoc({ parentCommunityId: 'attacker', docId: 'other-id', communityId: 'attacker' }),
        // communities 以外のパス
        eventDoc({ root: 'legacy', parentCommunityId: 'victim', docId: 'event-1', communityId: 'victim' }),
      ],
    })

    const events = await getPathConsistentEventsById('event-1')

    expect(events).toEqual([{ id: 'event-1', community_id: 'victim' }])
  })

  it('一致する文書が無ければ空配列', async () => {
    queryGetMock.mockResolvedValue({ docs: [] })

    expect(await getPathConsistentEventsById('event-1')).toEqual([])
  })
})

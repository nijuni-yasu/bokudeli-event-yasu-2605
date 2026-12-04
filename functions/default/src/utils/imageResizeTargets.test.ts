import { describe, expect, it } from 'vitest'
import {
  getChatAttachmentStoragePath,
  getCommunityAlbumItemStoragePath,
  getCommunityCoverStoragePath,
  getCommunityIconStoragePath,
  getEventCoverStoragePath,
  getEventMenuImageStoragePath,
  getMenuImageStoragePath,
  getOriginalImageStoragePath,
  getShopCoverStoragePath,
  getTinymceImageStoragePath,
  getUserImageStoragePath,
  getEnterpriseLogoStoragePath,
} from '@shokujii/common/utils/storagePaths.js'
import { findImageResizeTarget } from './imageResizeTargets.js'

describe('findImageResizeTarget', () => {
  it.each([
    [getEventCoverStoragePath('c1', 'e1'), 'eventCover', 1600, 'public, max-age=3600'],
    [getEventMenuImageStoragePath('c1', 'e1', 'm1'), 'eventMenuImage', 800, 'public, max-age=3600'],
    [getCommunityIconStoragePath('c1'), 'communityIcon', 400, 'public, max-age=3600'],
    [getCommunityCoverStoragePath('c1'), 'communityCover', 1600, 'public, max-age=3600'],
    [getCommunityAlbumItemStoragePath('c1', 'a1'), 'communityAlbumItem', 1600, 'public, max-age=31536000'],
    [getShopCoverStoragePath('p1', 's1'), 'shopCover', 1600, 'public, max-age=3600'],
    [getMenuImageStoragePath('p1', 'm1'), 'menuImage', 800, 'public, max-age=3600'],
    [getChatAttachmentStoragePath('r1', 'msg1', 'att1'), 'chatAttachment', 1600, 'private, max-age=86400'],
  ])('%s は %s（長辺 %d）', (path, kind, maxSize, cacheControl) => {
    expect(findImageResizeTarget(path)).toEqual({ kind, maxSize, cacheControl })
  })

  it.each([
    ['退避した元画像', getOriginalImageStoragePath(getEventCoverStoragePath('c1', 'e1'))],
    ['ユーザーアイコン（別トリガーで対応済み）', getUserImageStoragePath('u1')],
    ['ユーザーアイコンのサムネイル', getUserImageStoragePath('u1', 'small')],
    ['TinyMCE 画像（クライアントで対応済み）', getTinymceImageStoragePath('c1', 'e1', 'uuid')],
    ['エンタープライズのロゴ', getEnterpriseLogoStoragePath('ent1')],
    ['階層が深いパス', `${getEventCoverStoragePath('c1', 'e1')}/extra`],
    ['チャット添付より浅いパス', 'chat_rooms/r1/msg1'],
  ])('%s は対象外', (_label, path) => {
    expect(findImageResizeTarget(path)).toBeNull()
  })
})

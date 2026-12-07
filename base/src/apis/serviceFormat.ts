import { functions } from '@shokujii/base/firebase'
import { httpsCallable, type HttpsCallableResult } from 'firebase/functions'
import type { DeleteServiceFormatRequest, UpsertServiceFormatRequest } from '@shokujii/common/apis/serviceFormat.js'

export const upsertServiceFormat = (input: UpsertServiceFormatRequest): Promise<HttpsCallableResult<void>> =>
  httpsCallable<UpsertServiceFormatRequest, void>(functions, 'upsertServiceFormat')(input)
export const deleteServiceFormat = (input: DeleteServiceFormatRequest): Promise<HttpsCallableResult<void>> =>
  httpsCallable<DeleteServiceFormatRequest, void>(functions, 'deleteServiceFormat')(input)

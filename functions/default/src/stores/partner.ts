import {
  getFirestore,
  FirestoreDataConverter,
  QueryDocumentSnapshot,
  DocumentData,
  Transaction,
} from 'firebase-admin/firestore'
import { PartnerMenu } from '@shokujii/common/schemas/PartnerMenu.js'
import { PartnerOption } from '@shokujii/common/schemas/PartnerOption.js'
import { PartnerShop } from '@shokujii/common/schemas/PartnerShop.js'
import { PartnerMenuList } from '@shokujii/common/schemas/PartnerMenuList.js'
import {
  PartnerServiceFormat,
  ServiceFormatTypeSchema,
  type ServiceFormatType,
} from '@shokujii/common/schemas/PartnerServiceFormat.js'
import { Event } from '@shokujii/common/schemas/Event.js'
import { createModuleLogger } from '../utils/logger.js'

const logger = createModuleLogger('partnerStore')

class PartnerMenuConverter implements FirestoreDataConverter<PartnerMenu> {
  toFirestore(order: PartnerMenu): DocumentData {
    return order.toFirestore()
  }
  fromFirestore(snapshot: QueryDocumentSnapshot): PartnerMenu {
    const partnerId = snapshot.ref.parent.parent!.id
    return new PartnerMenu(partnerId, snapshot.id, snapshot.data())
  }
}

class PartnerOptionConverter implements FirestoreDataConverter<PartnerOption> {
  toFirestore(option: PartnerOption): DocumentData {
    return option.toFirestore()
  }
  fromFirestore(snapshot: QueryDocumentSnapshot): PartnerOption {
    const partnerId = snapshot.ref.parent.parent!.id
    return new PartnerOption(partnerId, snapshot.id, snapshot.data())
  }
}

class PartnerShopConverter implements FirestoreDataConverter<PartnerShop> {
  toFirestore(order: PartnerShop): DocumentData {
    return order.toFirestore()
  }
  fromFirestore(snapshot: QueryDocumentSnapshot): PartnerShop {
    const partnerId = snapshot.ref.parent.parent!.id
    return new PartnerShop(partnerId, snapshot.id, snapshot.data())
  }
}

class PartnerMenuListConverter implements FirestoreDataConverter<PartnerMenuList> {
  toFirestore(menuList: PartnerMenuList): DocumentData {
    return menuList.toFirestore()
  }
  fromFirestore(snapshot: QueryDocumentSnapshot): PartnerMenuList {
    const partnerId = snapshot.ref.parent.parent!.id
    return new PartnerMenuList(partnerId, snapshot.id, snapshot.data())
  }
}

class PartnerServiceFormatConverter implements FirestoreDataConverter<PartnerServiceFormat> {
  toFirestore(format: PartnerServiceFormat): DocumentData {
    return format.toFirestore()
  }
  fromFirestore(snapshot: QueryDocumentSnapshot): PartnerServiceFormat {
    const shopRef = snapshot.ref.parent.parent!
    const partnerId = shopRef.parent.parent!.id
    // ドキュメント ID は種類（delivery / takeout / eatin）
    return new PartnerServiceFormat(partnerId, shopRef.id, ServiceFormatTypeSchema.parse(snapshot.id), snapshot.data())
  }
}

export class Partner {
  constructor(readonly id: string) {}

  async getMenus(transaction?: Transaction): Promise<PartnerMenu[]> {
    const db = getFirestore()
    const menusRef = db
      .collection('partners')
      .doc(this.id)
      .collection('menus')
      .withConverter(new PartnerMenuConverter())
    const snapshot = await (transaction === undefined ? menusRef.get() : transaction.get(menusRef))
    return snapshot.docs.map((doc) => doc.data())
  }

  async getMenu(menuId: string, transaction?: Transaction): Promise<PartnerMenu | undefined> {
    const db = getFirestore()
    const menuRef = db
      .collection('partners')
      .doc(this.id)
      .collection('menus')
      .doc(menuId)
      .withConverter(new PartnerMenuConverter())
    const snapshot = await (transaction === undefined ? menuRef.get() : transaction.get(menuRef))
    return snapshot.data()
  }

  async saveMenu(menu: PartnerMenu, transaction?: Transaction): Promise<void> {
    const db = getFirestore()
    const menusRef = db
      .collection('partners')
      .doc(this.id)
      .collection('menus')
      .withConverter(new PartnerMenuConverter())
    if (transaction === undefined) {
      await menusRef.doc(menu.id).set(menu, { merge: true })
    } else {
      transaction.set(menusRef.doc(menu.id), menu, { merge: true })
    }
  }

  async getOptions(transaction?: Transaction): Promise<PartnerOption[]> {
    const db = getFirestore()
    const optionsRef = db
      .collection('partners')
      .doc(this.id)
      .collection('options')
      .withConverter(new PartnerOptionConverter())
    const snapshot = await (transaction === undefined ? optionsRef.get() : transaction.get(optionsRef))
    return snapshot.docs.map((doc) => doc.data())
  }

  async getOption(optionId: string, transaction: Transaction): Promise<PartnerOption | undefined> {
    const optionRef = getFirestore()
      .collection('partners')
      .doc(this.id)
      .collection('options')
      .doc(optionId)
      .withConverter(new PartnerOptionConverter())
    return (await transaction.get(optionRef)).data()
  }

  async getMenusUsingOption(optionId: string, transaction: Transaction): Promise<PartnerMenu[]> {
    const menusQuery = getFirestore()
      .collection('partners')
      .doc(this.id)
      .collection('menus')
      .where('option_ids', 'array-contains', optionId)
      .withConverter(new PartnerMenuConverter())
    return (await transaction.get(menusQuery)).docs.map((snapshot) => snapshot.data())
  }

  saveOption(option: PartnerOption, transaction: Transaction): void {
    const optionRef = getFirestore()
      .collection('partners')
      .doc(this.id)
      .collection('options')
      .doc(option.id)
      .withConverter(new PartnerOptionConverter())
    transaction.set(optionRef, option)
  }

  deleteOption(optionId: string, transaction: Transaction): void {
    const optionRef = getFirestore()
      .collection('partners')
      .doc(this.id)
      .collection('options')
      .doc(optionId)
      .withConverter(new PartnerOptionConverter())
    transaction.delete(optionRef)
  }

  async getMenuList(menuListId: string, transaction?: Transaction): Promise<PartnerMenuList | undefined> {
    const menuListRef = getFirestore()
      .collection('partners')
      .doc(this.id)
      .collection('menu_lists')
      .doc(menuListId)
      .withConverter(new PartnerMenuListConverter())
    const snapshot = await (transaction === undefined ? menuListRef.get() : transaction.get(menuListRef))
    return snapshot.data()
  }

  saveMenuList(menuList: PartnerMenuList, transaction: Transaction): void {
    const menuListRef = getFirestore()
      .collection('partners')
      .doc(this.id)
      .collection('menu_lists')
      .doc(menuList.id)
      .withConverter(new PartnerMenuListConverter())
    transaction.set(menuListRef, menuList)
  }

  private serviceFormatsRef(shopId: string) {
    return getFirestore()
      .collection('partners')
      .doc(this.id)
      .collection('shops')
      .doc(shopId)
      .collection('service_formats')
      .withConverter(new PartnerServiceFormatConverter())
  }

  async getServiceFormats(shopId: string, transaction?: Transaction): Promise<PartnerServiceFormat[]> {
    const formatsRef = this.serviceFormatsRef(shopId)
    const snapshot = await (transaction === undefined ? formatsRef.get() : transaction.get(formatsRef))
    return snapshot.docs.map((doc) => doc.data())
  }

  async getServiceFormat(
    shopId: string,
    serviceFormatId: ServiceFormatType,
    transaction?: Transaction,
  ): Promise<PartnerServiceFormat | undefined> {
    const formatRef = this.serviceFormatsRef(shopId).doc(serviceFormatId)
    const snapshot = await (transaction === undefined ? formatRef.get() : transaction.get(formatRef))
    return snapshot.data()
  }

  saveServiceFormat(format: PartnerServiceFormat, transaction: Transaction): void {
    transaction.set(this.serviceFormatsRef(format.shop_id).doc(format.id), format)
  }

  async getShops(transaction?: Transaction): Promise<PartnerShop[]> {
    const db = getFirestore()
    const shopsRef = db
      .collection('partners')
      .doc(this.id)
      .collection('shops')
      .withConverter(new PartnerShopConverter())

    const snapshot = await (transaction === undefined ? shopsRef.get() : transaction.get(shopsRef))
    return snapshot.docs.map((doc) => doc.data())
  }

  async getShop(shopId: string, transaction?: Transaction): Promise<PartnerShop | undefined> {
    const db = getFirestore()
    const shopRef = db
      .collection('partners')
      .doc(this.id)
      .collection('shops')
      .doc(shopId)
      .withConverter(new PartnerShopConverter())
    const snapshot = await (transaction === undefined ? shopRef.get() : transaction.get(shopRef))
    return snapshot.data()
  }

  async saveShop(shop: PartnerShop, transaction?: Transaction): Promise<void> {
    const db = getFirestore()
    const shopsRef = db
      .collection('partners')
      .doc(this.id)
      .collection('shops')
      .withConverter(new PartnerShopConverter())
    if (transaction === undefined) {
      await shopsRef.doc(shop.id).set(shop, { merge: true })
    } else {
      transaction.set(shopsRef.doc(shop.id), shop, { merge: true })
    }
  }
}

// 基本的に getXXX には transaction を渡しているが、
// Partner には Document が存在しないので transaction では取得できない
export const getPartner = async (id: string): Promise<Partner | undefined> => {
  const db = getFirestore()
  const shopsRef = db.collection('partners').doc(id).collection('shops').withConverter(new PartnerShopConverter())
  const shops = await shopsRef.listDocuments()
  return shops.length !== 0 ? new Partner(id) : undefined
}

export const getEventPartnerShop = async (
  event: Event,
  transaction?: Transaction,
): Promise<PartnerShop | undefined> => {
  const db = getFirestore()
  const shopRef = db
    .collection('partners')
    .doc(event.partner_id)
    .collection('shops')
    .doc(event.shop_id)
    .withConverter(new PartnerShopConverter())
  const snapshot = await (transaction === undefined ? shopRef.get() : transaction.get(shopRef))
  return snapshot.data()
}

export type ApprovedPartnerShopEntry = {
  shop: PartnerShop
  /** ドキュメントの最終更新日時（epoch ms）。PartnerShop.updatedAt は読み込んだ時刻になるため別に返す */
  updateTimeMillis: number
}

/** 承認済みの店舗をすべて返す。スキーマに合わない店舗は警告ログを出して除く（1 店舗の不備で全体を失敗させない） */
export const getApprovedPartnerShops = async (): Promise<ApprovedPartnerShopEntry[]> => {
  const snapshot = await getFirestore()
    .collectionGroup('shops')
    .where('is_approved', '==', true)
    .withConverter(new PartnerShopConverter())
    .get()
  return snapshot.docs.flatMap((doc) => {
    try {
      return [{ shop: doc.data(), updateTimeMillis: doc.updateTime.toMillis() }]
    } catch (error) {
      logger.warn('Skipped partner shop that does not match the schema', { path: doc.ref.path, error })
      return []
    }
  })
}

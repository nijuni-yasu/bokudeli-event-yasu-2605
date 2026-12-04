# Storage 画像のリサイズ

Issue: #820（親）/ #448 / #449 / #450 / #2498 / #2499、既存画像の backfill: #2500、cacheControl: #2303 / #2526

## 1. 方式

Functions の Storage トリガーが、アップロードされた画像を**同じパスに上書きリサイズ**し、元画像を **`_originals/<元のパス>`** に退避する。

- URL が変わらないため、表示側（`convertStoragePathToURL`）・メール / LINE / OGP / フライヤー・Firestore は変更しない
- 縮小版を別ファイルで作る方式（srcset 等）は採用しなかった。表示側の差し替え範囲が広く、アップロード直後に縮小版が無い間の扱いも必要になるため
- 元画像を残しているので、将来 srcset / 複数サイズ / Firestore への画像メタデータ保持などに作り直す場合も、`_originals/` からバッチで再生成できる

## 2. 対象と設定

正本は `functions/default/src/utils/imageResizeTargets.ts`。

| 種類 | パス | 長辺上限 | cacheControl |
|---|---|---:|---|
| イベントカバー | `communities/{c}/events/{e}/cover` | 1600 | `public, max-age=3600` |
| イベントメニュー画像 | `communities/{c}/events/{e}/menus/{m}/image` | 800 | `public, max-age=3600` |
| コミュニティアイコン | `communities/{c}/community/icon` | 400 | `public, max-age=3600` |
| コミュニティカバー | `communities/{c}/community/cover` | 1600 | `public, max-age=3600` |
| コミュニティアルバム | `communities/{c}/album_items/{id}` | 1600 | `public, max-age=31536000` |
| 店舗カバー | `partners/{p}/shops/{s}/cover` | 1600 | `public, max-age=3600` |
| 店舗メニュー画像 | `partners/{p}/menus/{m}/image` | 800 | `public, max-age=3600` |
| チャット添付 | `chat_rooms/{r}/{msg}/{att}` | 1600 | `private, max-age=86400` |

対象外: ユーザーアイコン（`generateUserImageThumbnail` で縮小版を生成済み）、TinyMCE 画像（クライアントで縮小済み）、エンタープライズの画像。

### cacheControl

値の正本は `common/src/constants/storageCacheControl.ts`（#2303）。指定しないと Firebase Storage は `private, max-age=0` で配信する。

- リサイズ対象は、リサイズ後の保存時（またはマーカー付与時）に Functions が付ける。クライアントのアップロードでは付けないため、縮小前の画像は `private, max-age=0` のままで長期キャッシュに載らない
- 公開画像は固定パスに上書きされるため、差し替えが閲覧者に遅れて見えないよう 1 時間に留める
- コミュニティアルバムは `replaceAlbumImage` で同じパスに上書きされるが、表示 URL に保存値の `updated_at` を `&v=` で付けている（`convertStoragePathToURL` の第 2 引数）。`updated_at` は画像のアップロード完了後に更新するため、1 年にしている。アルバムを表示する箇所を増やすときは必ずバージョンを付ける
- チャット添付はメンバー限定 read のため、共有キャッシュに載らないよう `private`。パスは追記のみで上書きされないため 1 日にしている
- 固定パスの画像に画像バージョンを持たせて 1 年にする対応は #2526

リサイズ対象外の画像は、アップロード時に付ける。

| 種類 | パス | cacheControl | 付ける箇所 |
|---|---|---|---|
| ユーザーアイコン | `users/{u}/avatar` | `public, max-age=3600` | `base/src/stores/user.ts`（`uploadUserImage`）、`functions/default/src/user.ts`（プロバイダ画像の取り込み） |
| ユーザーアイコンのサムネイル | `users/{u}/avatar_thumb_*` | `public, max-age=3600` | `functions/default/src/userImage.ts`（`generateUserImageThumbnail`） |
| エンタープライズのロゴ | `enterprises/{e}/logo/company-logo.png` | `public, max-age=3600` | `enterprise/src/pages/admin/settings.vue`。表示 URL は enterprise の `updated_at` でキャッシュバストしている |
| TinyMCE 画像 | `communities/{c}/events/{e}/tinymce/{uuid}` | `public, max-age=31536000` | `base/src/stores/event.ts`（`uploadEventDescImage`）。uuid 付きの追記のみのパス |

## 3. 処理（`resizeStorageImage`）

1. 対象パスでない、または customMetadata `image_processed` が `v1` なら何もしない（上書き保存による再発火もここで止まる）
2. contentType が GIF / APNG なら、cacheControl とマーカーだけ付ける
3. 画像を読み、次で判定する（`utils/storageImageResizePlan.ts`）
   - JPEG / PNG / WebP 以外、またはアニメーション → マーカーだけ（`image/png` で上がった APNG も acTL チャンクで判定する）
   - 長辺が上限を超える → 縮小
   - 上限以下でも 1MB を超える → 同じ寸法で再エンコード（小さくならなければ置き換えない）
   - それ以外 → マーカーだけ
   - マーカーだけ付けるときは、前の世代で退避した元画像（本体の作成時刻より前のもの）を削除する。この世代では本体そのものが元画像のため
4. 書き換える場合は、元画像を `_originals/` にコピーしてから、同じ形式で上書き保存する
   - 退避コピーでは Firebase のダウンロードトークン（`firebaseStorageDownloadTokens`）を除く。残すと、公開画像のメタデータから得たトークンで `_originals/` を読めてしまう
   - contentType は再エンコードした形式から決める（アップロード時の `application/octet-stream` 等を引き継がない）
   - JPEG は quality 80（mozjpeg）、PNG は compressionLevel 9、WebP は quality 80
   - 形式は変えない（メールの WebP 非対応、チャットの `content_type` とのずれを避ける）
   - EXIF Orientation はピクセルに反映し、EXIF（位置情報を含む）は書き出さない
   - 処理中に再アップロードされた場合は、世代の前提条件（`ifGenerationMatch`）で上書きしない

- 30MB を超えるファイルは読まずにマーカーだけ付ける（`communities/` `partners/` は Rules にサイズ上限が無いため、メモリ不足を防ぐ）
- ヘッダは読めても本体が壊れている画像（末尾が欠けた JPEG 等）は、縮小に失敗した時点でマーカーだけ付けて残す（backfill で毎回拾い直さないため）
- 退避コピーの前に本体が上書きされていた（古い世代の処理が遅れて来た）場合は、何もせず終わる

### 失敗したとき（再試行）

- 関数の再試行を有効にしている（`retry: true`。#2518）。通信の切断（ECONNRESET 等）・408・429・5xx の一時エラーは投げ直し、同じイベントでやり直す（判定は `utils/storageTransientError.ts`）
- それ以外の例外（403 などの HTTP エラー、想定外の例外）は再実行しても直らないため、error ログ（`Failed to process image; not retrying`）を残して正常終了する。マーカーは付かないので、backfill の残件確認で拾える
- 壊れた画像など画像側の問題は、これまでどおりマーカーだけ付けて正常終了する（再試行しない）
- やり直しても古い内容で上書きしない。各段階は次のとおり冪等
  - 読み込みと退避コピーは、イベントの世代を固定している。本体が上書き済みなら 404 で何もせず終わるため、縮小済みの本体や新しい画像で `_originals/` を上書きしない
  - 退避コピーは同じ世代から同じ内容を書くだけなので、何度やっても結果は同じ
  - 上書き保存は `ifGenerationMatch`、マーカー付与は `ifGenerationMatch` と `ifMetagenerationMatch` を付けている。済んだ後のやり直しは 412 で止まる
  - 古い退避の削除は、時刻と世代の条件で、この世代より新しい退避を消さない
- バケットのバージョニングは無効が前提（有効だと上書き済みの世代も読めるため、古い世代の退避コピーが通ってしまう）

### 方針を変えて再処理するとき

**マーカーの値（`v1`）を上げるだけでは再処理に使えない。** そのまま `v2` で再発火させると、縮小済みの本体で `_originals/` を上書きするか、本体の書き直しで作成時刻が新しくなり、本当の元画像を「古い世代の退避」とみなして削除してしまう。上限サイズの変更などで作り直すときは、`_originals/` を入力にして本体を作り直す手順（バッチ）を別途用意する。

## 4. 元画像の扱い

- `_originals/` は Storage Rules のどの `match` にも当たらないため、クライアントからは読み書きできない（Admin SDK のみ）
- 元ファイルが削除されたら `deleteStorageImageOriginal`（`onObjectDeleted`）が `_originals/` 側も削除する。上書きでも旧世代の削除イベントが届くため、次の場合は消さない
  - 本体がまだ存在する
  - 元画像の更新日時が削除イベントより後（再アップロードやコピーで退避し直された）
- `eventCopy` / `copyCommunityCoverToEvent` / `eventMenusSnapshot` は `copyStorageImageWithOriginal`（`utils/storageImageCopy.ts`）で、本体と元画像を一緒にコピーする。元画像側の操作は補助なので、失敗しても warn ログだけにして本体のコピー結果を優先する
- 既知の制約: コピー元が再アップロードされてから、そのトリガーが古い元画像を消すまでの数秒の間にコピーすると、古い元画像がコピー先に複製されうる。窓が狭いため許容している。厳密にするなら、本体の customMetadata に元画像の generation を記録し、一致する場合だけ複製する

## 5. 既存画像（backfill）

`bokudeli-event-batch` の task で、対象パスにあってマーカーが無いファイルを**自分自身にコピー（rewrite）**し、`resizeStorageImage` を再発火させる。リサイズ処理をバッチ側に複製しないため。手順は batch リポジトリの runbook を参照（#2500）。

- 対象パスのパターンは batch 側にも複製している。`imageResizeTargets.ts` を変えたら batch 側も更新する
- Functions を対象環境にデプロイしてから実行する（実行中の新規アップロードも漏れない）

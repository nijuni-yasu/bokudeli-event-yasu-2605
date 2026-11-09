# ブランチ fix/2494 レビュー記録

### RC 一覧（サマリ）

| 対応 | RC | GitHub id | 評価 | ステータス | PRスコープ | ラベル | 種別 | 工数 | 要約 |
|:----:|:---|:---|:---|:---|:---|:---|:---|:---|:---|
| [x] | RC-1 | 6742708228 | 🟡 修正提案 | ✅ 対応済み | 📌 スコープ内 | 💾 データ | 🔧 微修正 | S | コミュニティ作成者の members 文書には roles の値を問わず書ける<br>`firestore.rules` の members create（作成者判定の分岐）<br>スキーマに無いロールや不正値が保存され得る<br>作成者の分岐を `roles == ['manager']` に限定し、拒否テストを追加した |
| [x] | RC-2 | 5827414056 | 👌 修正不要 | — | — | — | 👀 確認のみ | — | Copilot の review overview（変更概要と未解決 1 件の目次）<br>リンク先 `#discussion_r4513921443` は RC-3 で評価済み<br>目次自体に追加の修正要求はない |
| [ ] | RC-3 | 4513921443 | 🚨 必須修正 | 未着手 | ❓ 要確認 | 💾 データ | 📄 ドキュメントのみ | S | 新 Rules が画面より先に適用されると、旧画面からのコミュニティ作成で manager 文書だけ拒否される<br>`deploy_firestore.yml` と各 Hosting の workflow が同じ push で並行に走る<br>作成者が管理できないコミュニティが残る<br>PR 本文に順序と復旧手順を追記済み。リリース手順への反映は人が判断する |

---

## 評価セッション（2026-11-09 23:49・review-comments-evaluate）

- **評価日時**: 2026-11-09 23:49 JST
- **評価者**: Claude Code（`/review-comments-evaluate` auto モード）
- **ブランチ名**: `fix/2494`
- **PR**: [#2495](https://github.com/nijuniinc/bokudeli-event-new/pull/2495)
- **REVIEW_REQUEST_SINCE**: 2026-11-09T14:33:43Z
- **partial**: true（watcher 判定。Codex は「Didn't find any major issues」で完了）
- **Outdated 除外件数**: 0
- **レビュー非該当スキップ件数**: 3（6742656151 レビュー依頼の定型文 / 6742656545 Codex Review Summary の状態表示 / 6742685130 Codex 問題なしのみ）
- **重複除外**: なし
- **手順 4a 自動修正**: RC-1（🟡 1 件）

### RC 一覧（サマリ）

| 対応 | RC | GitHub id | 評価 | ステータス | PRスコープ | ラベル | 種別 | 工数 | 要約 |
|:----:|:---|:---|:---|:---|:---|:---|:---|:---|:---|
| [x] | RC-1 | 6742708228 | 🟡 修正提案 | ✅ 対応済み | 📌 スコープ内 | 💾 データ | 🔧 微修正 | S | コミュニティ作成者の members 文書には roles の値を問わず書ける<br>`firestore.rules` の members create（作成者判定の分岐）<br>スキーマに無いロールや不正値が保存され得る<br>作成者の分岐を `roles == ['manager']` に限定し、拒否テストを追加した |
| [x] | RC-2 | 5827414056 | 👌 修正不要 | — | — | — | 👀 確認のみ | — | Copilot の review overview（変更概要と未解決 1 件の目次）<br>リンク先 `#discussion_r4513921443` は RC-3 で評価済み<br>目次自体に追加の修正要求はない |
| [ ] | RC-3 | 4513921443 | 🚨 必須修正 | 未着手 | ❓ 要確認 | 💾 データ | 📄 ドキュメントのみ | S | 新 Rules が画面より先に適用されると、旧画面からのコミュニティ作成で manager 文書だけ拒否される<br>`deploy_firestore.yml` と各 Hosting の workflow が同じ push で並行に走る<br>作成者が管理できないコミュニティが残る<br>PR 本文に順序と復旧手順を追記済み。リリース手順への反映は人が判断する |

### RC-1（GitHub id: 6742708228）

**識別子**: RC-1（GitHub id: 6742708228）

**レビュワー**: Copilot

**指摘箇所**: `firestore.rules:387`（PR 会話コメント。インライン投稿なし）

**該当コード（レビュー時点の diff）**:

（インライン指摘なし）

**レビュワーのコメント（原文）**:

🟡 **修正提案** [🔧微修正/S]: [`firestore.rules:387`](https://github.com/nijuniinc/bokudeli-event-new/blob/fix/2494/firestore.rules#L387) 作成者判定が真なら `roles` の値を問わず許可するため、現在の `CommunityMemberRolesType` にない任意のロールや不正値も保存できます。コミュニティ作成時も `roles` は `['manager']` のみ許可し、それ以外を拒否する Rules テストを追加することを提案します。

この環境では Files changed へのインライン review comment を投稿する機能がないため、このスレッドに該当ファイル・行を明記して報告しました。

**コメント要約**:

1. コミュニティ作成者の members 文書には roles の値を問わず書ける
2. `firestore.rules` の members create（作成者判定の分岐）
3. スキーマに無いロールや不正値が保存され得る
4. 作成者の分岐を `roles == ['manager']` に限定し、拒否テストを追加した

**評価**: 🟡 修正提案

**ステータス**: ✅ 対応済み

**PRスコープ**: 📌 スコープ内

**ラベル**: 💾 データ

**変更種別**: 🔧 微修正

**想定工数**: S

**判断理由**: 作成者はそのコミュニティの manager になる本人なので権限昇格ではないが、`CommunityMemberRolesType` 外の値が保存されるとスキーマとずれる。クライアントは常に `['manager']` を書くため、Rules で同値に限定しても既存の作成フローは壊れない。手順 4a で `request.resource.data.roles == ['manager']` を追加し、`tests/firestore-rules/src/communityMembers.test.ts` に「コミュニティ作成時でも manager 以外の roles は書けない」を追加した（Rules テスト 137 件成功）。

---

### RC-2（GitHub id: 5827414056）

**識別子**: RC-2（GitHub id: 5827414056）

**レビュワー**: Copilot（copilot-pull-request-reviewer）

**指摘箇所**: PR トップレベル（review overview）

**該当コード（レビュー時点の diff）**:

（インライン指摘なし）

**レビュワーのコメント（原文）**:

<!-- ccr-overview-v2 -->

### 🟡 Changes recommended

Rules と各アプリのデプロイ順序が保証されておらず、新 Rules が先に適用されると旧画面からの manager 文書作成が拒否され、作成者が管理できないコミュニティが残るためです。

<details open>
<summary><strong>1 open issue</strong></summary>

- <picture><source media="(prefers-color-scheme: dark)" srcset="https://github.githubassets.com/static/images/icons/copilot-code-review/medium-v2-dark.svg"><source media="(prefers-color-scheme: light)" srcset="https://github.githubassets.com/static/images/icons/copilot-code-review/medium-v2-light.svg"><img src="https://github.githubassets.com/static/images/icons/copilot-code-review/medium-v2-light.png" alt="Medium severity" width="62" height="18" align="texttop"></picture> [アプリ配信完了前の Rules 適用で管理不能なコミュニティが残る](https://github.com/nijuniinc/bokudeli-event-new/pull/2495#discussion_r4513921443) · New
</details>

<details>
<summary><strong>What changed in this PR</strong></summary>

コミュニティメンバーの本人作成による管理者権限の不正取得を防ぎ、正規のコミュニティ作成・参加フローを維持する修正です。

**変更内容:**
- 本人によるメンバー作成時の `roles` を制限し、管理者付与はコミュニティ本体の同時新規作成時に許可します。
- コミュニティ本体と作成者のメンバー文書を、converter 付きの参照で同一 batch に保存します。
- 権限の回帰テスト14件を追加し、仕様概要とセキュリティ診断記録を更新します。

| File | Description |
| ---- | ----------- |
| `tests/​firestore-rules/​src/​communityMembers.test.ts` | 権限昇格の拒否と、作成・参加・管理操作の許可を検証します。 |
| `firestore.rules` | 本人によるメンバー作成時の権限を制限します。 |
| `documents/​セキュリティ診断/​2026-10-10.md` | S-1 の対応状況と修正内容を記録します。 |
| `documents/​00_仕様概要/​01_仕様概要.md` | メンバー作成と管理者付与の条件を明記します。 |
| `base/​src/​stores/​community.ts` | コミュニティ作成と作成者への管理者付与を原子的に保存します。 |
</details>

<sub>Review effort: Balanced</sub>

**コメント要約**:

1. Copilot の review overview（変更概要と未解決 1 件の目次）
2. リンク先 `#discussion_r4513921443` は RC-3 で評価済み
3. 目次自体に追加の修正要求はない

**評価**: 👌 修正不要

**ステータス**: —

**PRスコープ**: —

**ラベル**: —

**変更種別**: 👀 確認のみ

**想定工数**: —

**判断理由**: 目次と変更概要のみ。リンク先のインライン指摘はインライン取得結果に存在し、RC-3 として評価した。

---

### RC-3（GitHub id: 4513921443）

**識別子**: RC-3（GitHub id: 4513921443）

**レビュワー**: Copilot

**指摘箇所**: `firestore.rules:387`

**該当コード（レビュー時点の diff）**:

```diff
@@ -372,8 +372,19 @@ service cloud.firestore {
                 allow write: if false;
             }
             match /members/{memberId} {
+                // 本人が書ける roles は空だけ（参加）。manager は、同じ batch でコミュニティ本体を新規作成する作成者だけが自分に付けられる（#2494）
+                function memberRolesEmptyOnCreate() {
+                    return !('roles' in request.resource.data)
+                        || (request.resource.data.roles is list && request.resource.data.roles.size() == 0);
+                }
+                function isCreatingCommunityInSameWrite() {
+                    return !exists(/databases/$(database)/documents/communities/$(community))
+                        && existsAfter(/databases/$(database)/documents/communities/$(community));
+                }
                 allow read: if true
-                allow create: if isSupport() || isManager() || (request.auth != null && request.auth.uid == memberId)
+                allow create: if isSupport() || isManager()
+                              || (request.auth != null && request.auth.uid == memberId
+                                  && (memberRolesEmptyOnCreate() || isCreatingCommunityInSameWrite()))
```

**レビュワーのコメント（原文）**:

[must] `deploy_firestore.yml` と `deploy_user.yml` / `deploy_partner.yml` / `deploy_enterprise.yml` は同じ push から独立して起動するため、「同じリリース」でも新 Rules が先に適用され得ます。その間に旧画面で作成すると、コミュニティ本体だけ保存され、manager 文書が拒否されて作成者が管理できないコミュニティが残ります。batch 対応版は旧 Rules でも動くため、全対象アプリの配信完了後に Rules を適用する順序を保証し、旧コードを保持する既存タブの再読み込みもリリース手順に含めてください。

**コメント要約**:

1. 新 Rules が画面より先に適用されると、旧画面からのコミュニティ作成で manager 文書だけ拒否される
2. `deploy_firestore.yml` と各 Hosting の workflow が同じ push で並行に走る
3. 作成者が管理できないコミュニティが残る
4. PR 本文に順序と復旧手順を追記済み。リリース手順への反映は人が判断する

**評価**: 🚨 必須修正

**ステータス**: 未着手

**PRスコープ**: ❓ 要確認

**ラベル**: 💾 データ

**変更種別**: 📄 ドキュメントのみ

**想定工数**: S

**判断理由**: 指摘は正しい。`deploy_firestore.yml` は `firestore.rules` の変更で、Hosting 系は `base/**` 等の変更で、同じ push から並行に起動する。Rules のデプロイは Hosting より早く終わるため、その間と、旧コードを開いたままのタブでは、コミュニティ本体だけ作られて manager 文書が拒否される（旧コードは 2 つの `setDoc` を並列に投げるため）。新しいクライアントは旧 Rules でも動くので、Hosting（user / partner / enterprise）の配信完了後に Rules を適用すれば防げる。CI の順序を変えるのは本 PR の範囲を超え、本番のリリース手順はエージェントが変更・実行しない（AGENTS.md）ため ❓ 要確認とした。PR 本文に、推奨の順序（Hosting 完了後に `deploy_firestore.yml` を適用）と、残った場合の復旧方法（作成者の members 文書に `roles: ['manager']` を Firestore コンソール等で付与）を追記した。どのリリース（v2.16 に入れるか、次のリリースか）と手順書への反映は人が決める。

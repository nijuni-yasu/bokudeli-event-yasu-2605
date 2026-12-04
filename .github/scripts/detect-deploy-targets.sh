#!/usr/bin/env bash
# deploy_pipeline.yml 用。BASE_SHA..HEAD_SHA の変更ファイルから、デプロイ対象を判定する。
# 出力は GitHub Actions の output 形式（key=true|false）で標準出力へ書く。
#
#   BASE_SHA  比較元（空・存在しないコミットのときは全対象を true にする）
#   HEAD_SHA  比較先（必須）
#
# 対象ごとの paths は旧 deploy_*.yml の on.push.paths を引き継ぎ、次を足している（#2202 / #2226）。
# - Hosting 4 本に common/** と firebase.json（common はアプリにバンドルされ、
#   firebase.json は Hosting の rewrite 先 Function を含むため）
set -euo pipefail

: "${HEAD_SHA:?HEAD_SHA is required}"
BASE_SHA="${BASE_SHA:-}"

TARGETS=(functions user partner enterprise support)

pattern_for() {
  case "$1" in
    functions)
      echo '^(functions/|common/|\.github/actions/deploy/)|^(firebase\.json|\.github/workflows/deploy_functions\.yml|\.github/scripts/firebase-deploy-functions\.sh|\.agents/scripts/parse_failure_policy_functions\.py)$'
      ;;
    user | partner | enterprise | support)
      echo "^($1/|base/|common/)|^(firebase\\.json|\\.github/workflows/deploy_$1\\.yml)\$"
      ;;
    *)
      echo "unknown target: $1" >&2
      return 1
      ;;
  esac
}

emit_all() {
  local value="$1"
  for target in "${TARGETS[@]}"; do
    echo "${target}=${value}"
  done
}

if [[ -z "$BASE_SHA" ]] || [[ "$BASE_SHA" =~ ^0+$ ]] ||
  ! git cat-file -e "${BASE_SHA}^{commit}" 2>/dev/null; then
  echo "比較元が無いため全対象をデプロイします（BASE_SHA='${BASE_SHA}'）" >&2
  emit_all true
  exit 0
fi

# 2 点 diff（ツリー同士の比較）。祖先関係が無くても（production のロールバック等）差分を取れる。
# --no-renames: 移動元・移動先の両方のパスで判定する。blob:none の clone で類似度計算のための
# blob 取得も起きない。
CHANGED="$(git diff --no-renames --name-only "$BASE_SHA" "$HEAD_SHA")"
echo "比較: ${BASE_SHA}..${HEAD_SHA}（変更 $(printf '%s' "$CHANGED" | grep -c '' || true) 件）" >&2

for target in "${TARGETS[@]}"; do
  if printf '%s\n' "$CHANGED" | grep -Eq "$(pattern_for "$target")"; then
    echo "${target}=true"
  else
    echo "${target}=false"
  fi
done

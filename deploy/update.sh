#!/usr/bin/env bash
# OrcaView — обновление сайта https://orca.kim-g.ru/ одной командой по SSH
# Использование:
#   chmod +x update.sh
#   ./update.sh
# Или с передачей переменных:
#   GITHUB_REPO="username/orcaview" ./update.sh
#   GITHUB_REPO="username/orcaview" GITHUB_TOKEN="ghp_xxx" ./update.sh

set -euo pipefail

# === НАСТРОЙКИ (замените на свой репозиторий на GitHub) ===
GITHUB_REPO="${GITHUB_REPO:-OWNER/REPO}"
RELEASE_TAG="${RELEASE_TAG:-latest}"
ASSET_NAME="${ASSET_NAME:-orcaview-dist.zip}"
# Оставьте пустым для публичного репозитория; для приватного укажите токен (Contents: Read)
GITHUB_TOKEN="${GITHUB_TOKEN:-}"
# Папка сайта (по умолчанию — папка, в которой лежит этот скрипт)
SCRIPT_DIR="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd)"
TARGET_DIR="${TARGET_DIR:-$SCRIPT_DIR}"
# ==========================================================

if [[ "$GITHUB_REPO" == "OWNER/REPO" || ! "$GITHUB_REPO" =~ ^[A-Za-z0-9._-]+/[A-Za-z0-9._-]+$ ]]; then
  echo "Ошибка: укажите ваш репозиторий в переменной GITHUB_REPO (например: myuser/orcaview)." >&2
  exit 1
fi

if ! command -v curl >/dev/null 2>&1; then
  echo "Ошибка: на сервере не найден curl." >&2
  exit 1
fi

TMP_DIR="$(mktemp -d)"
cleanup() {
  rm -rf "$TMP_DIR"
}
trap cleanup EXIT

ZIP_FILE="$TMP_DIR/$ASSET_NAME"
EXTRACT_DIR="$TMP_DIR/extracted"
mkdir -p "$EXTRACT_DIR"

echo "==> Загрузка $ASSET_NAME из $GITHUB_REPO (релиз: $RELEASE_TAG)..."

if [[ -n "$GITHUB_TOKEN" ]]; then
  # Приватный репозиторий: получаем ID ассета через GitHub Releases API
  API_URL="https://api.github.com/repos/${GITHUB_REPO}/releases/tags/${RELEASE_TAG}"
  RELEASE_JSON="$(curl -fsSL \
    -H "Authorization: Bearer ${GITHUB_TOKEN}" \
    -H "Accept: application/vnd.github+json" \
    -H "User-Agent: OrcaView-Updater" \
    "$API_URL")"

  ASSET_ID="$(php -r '
    $data = json_decode(stream_get_contents(STDIN), true);
    $name = $argv[1];
    foreach ($data["assets"] ?? [] as $asset) {
      if (($asset["name"] ?? "") === $name) {
        echo $asset["id"];
        exit(0);
      }
    }
    exit(1);
  ' "$ASSET_NAME" <<< "$RELEASE_JSON" 2>/dev/null || true)"

  if [[ -z "$ASSET_ID" ]]; then
    echo "Ошибка: файл $ASSET_NAME не найден в релизе $RELEASE_TAG (проверьте GITHUB_TOKEN и права)." >&2
    exit 1
  fi

  curl -fsSL \
    -H "Authorization: Bearer ${GITHUB_TOKEN}" \
    -H "Accept: application/octet-stream" \
    -H "User-Agent: OrcaView-Updater" \
    "https://api.github.com/repos/${GITHUB_REPO}/releases/assets/${ASSET_ID}" \
    -o "$ZIP_FILE"
else
  # Публичный репозиторий: прямая ссылка на rolling-релиз
  DOWNLOAD_URL="https://github.com/${GITHUB_REPO}/releases/download/${RELEASE_TAG}/${ASSET_NAME}"
  curl -fsSL -H "User-Agent: OrcaView-Updater" "$DOWNLOAD_URL" -o "$ZIP_FILE"
fi

echo "==> Распаковка и проверка архива..."
if command -v unzip >/dev/null 2>&1; then
  unzip -oq "$ZIP_FILE" -d "$EXTRACT_DIR"
elif command -v php >/dev/null 2>&1; then
  php -r '
    $zip = new ZipArchive();
    if ($zip->open($argv[1]) !== true) { fwrite(STDERR, "Не удалось открыть ZIP\n"); exit(1); }
    for ($i = 0; $i < $zip->numFiles; $i++) {
      $name = $zip->getNameIndex($i);
      if (strpos($name, "..") !== false || str_starts_with($name, "/") || strpos($name, "\\") !== false) {
        fwrite(STDERR, "Опасный путь в архиве: $name\n"); exit(1);
      }
    }
    $zip->extractTo($argv[2]);
    $zip->close();
  ' "$ZIP_FILE" "$EXTRACT_DIR"
elif command -v python3 >/dev/null 2>&1; then
  python3 -m zipfile -e "$ZIP_FILE" "$EXTRACT_DIR"
else
  echo "Ошибка: нужен unzip, php (ZipArchive) или python3 для распаковки." >&2
  exit 1
fi

if [[ ! -f "$EXTRACT_DIR/index.html" ]]; then
  echo "Ошибка: в архиве нет index.html. Текущий сайт не изменён." >&2
  exit 1
fi

echo "==> Обновление файлов в $TARGET_DIR..."
# Удаляем старые хешированные чанки и старый workbox, чтобы не копить мусор
rm -rf "$TARGET_DIR/assets"
rm -f "$TARGET_DIR"/workbox-*.js "$TARGET_DIR"/sw.js "$TARGET_DIR"/registerSW.js

# Копируем все файлы, включая скрытый .htaccess, не трогая скрипты обновления и .well-known
if command -v cp >/dev/null 2>&1; then
  cp -a "$EXTRACT_DIR"/. "$TARGET_DIR"/
fi

echo "==> Готово! Сайт успешно обновлён."
if [[ -f "$TARGET_DIR/build-info.json" ]]; then
  echo "Информация о сборке:"
  cat "$TARGET_DIR/build-info.json"
  echo ""
fi

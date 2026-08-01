/**
 * デプロイ直後、PWA が古い JS チャンクを参照したまま新しいツールを開くと、
 * ビルドごとに変わるハッシュ付きファイル名がサーバー上に存在せず読み込みに失敗する。
 * このエラーかどうかを見分けて、ユーザーへの案内文を出し分ける。
 */
export function isChunkLoadError(error: unknown): boolean {
  const message = error instanceof Error ? error.message : String(error);
  return /dynamically imported module|Importing a module script failed|Failed to fetch/i.test(
    message,
  );
}

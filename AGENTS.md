# AGENTS.md

Muffroove は、再生中の曲情報を WebSocket で配信するデスクトップ音楽プレイヤーです（Electron + Svelte 5 + TypeScript、ビルドは electron-vite）。ユーザー向けの仕様は [README.md](README.md) にあります。

## コマンド

```bash
npm install          # postinstall で install-electron と electron-builder install-app-deps が走る（Node 22.12 以上）
npm run dev          # HMR 付きで起動
npm run typecheck    # tsc (main/preload) + svelte-check (renderer)
npm run lint         # eslint --fix（設定は eslint.config.mjs の flat config）
npm run format       # prettier --write
npm run build        # typecheck + electron-vite build → out/
npm run build:win    # インストーラ作成 → dist/（build:mac / build:linux もある）
```

テストはありません。変更後は `npm run typecheck` と `npm run lint` を実行し、挙動の確認が必要なら `npm run dev` で起動してください。

## 構成

```
src/
  main/        Electron メインプロセス (Node)
    index.ts       ウィンドウ生成（frame: false）、起動処理
    ipc.ts         ipcMain.handle の全ハンドラ（フォルダ選択、設定の保存/読込）
    protocol.ts    music:// プロトコル（ローカルの MP3 を Range 対応でストリーム配信）
    config.ts      electron-store による永続化（windowSize, volume, playlist, websocketPort）
    websocket.ts   ws による WebSocket サーバ、曲情報の配信
  preload/
    index.ts       contextBridge で window.electron / window.api を公開
    custom-api.ts  window.api の実装（ipcRenderer.invoke の薄いラッパ）
  renderer/
    global.d.ts    Window 型の拡張
    src/
      App.svelte, components/   UI（Controller, Playlist, Settings）
      lib/player.ts             Howler.js による再生と Howl のキャッシュ
      stores/musics.ts          プレイリストと再生状態のステートマシン
      stores/misc.ts            volume, loopPlaylist
  types/       プロセス間で共有する型（Music, PlayerState, CustomAPI）
```

型チェックは 2 系統に分かれています。`tsconfig.node.json` は main/preload、`tsconfig.json` は renderer が対象です（renderer は `strict: false`、`verbatimModuleSyntax: true` なので型のみの import には `import type` を使う）。

## 設計上の注意

- **IPC の追加・変更では 3 ファイルを揃える。** `src/main/ipc.ts` のハンドラ、`src/preload/custom-api.ts` の実装、`src/types/custom-api.d.ts` の型です。設定を永続化する場合は、`src/main/config.ts` に `loadXxx` / `saveXxx` の組も追加します。
- **再生操作は `stateControl` store を経由する。** UI から `player.ts` の関数を直接呼ばず、`stateControl.set('play' | 'stop' | 'next' | 'prev' | 'pause' | 'replay')` で操作します。状態遷移は `stores/musics.ts` の subscribe に集約されています。`controllable` は二重操作を防ぐフラグで、`play` の場合は Howl の `play` イベントで true に戻ります。
- **音声の読み込み。** メインプロセスが `music://local/<encodeURIComponent したパス>` で MP3 をストリーム配信し（`src/main/protocol.ts`、Range リクエスト対応）、renderer は Howl を `html5: true` で作って全体を読み込まずに再生します。CSP の `media-src` に `music:` を許可しています。`musicsInCache`（現在の曲から 3 曲分）だけを Howl として保持し、それ以外は unload します。曲は `Music.hash`（パスの MD5）で識別します。
- **対応フォーマットは MP3 のみ。** `openFolder` の拡張子フィルタ、`protocol.ts` の拡張子チェックと `Content-Type: audio/mpeg`、`websocket.ts` の `basename(path, '.mp3')` が MP3 前提になっています。
- **WebSocket のメッセージ形式は公開仕様。** `play {title} / {artist}`、`play {title}`、`play {filename}`、`stop` の 4 種類で、外部クライアントが依存しています。変更する場合は README の「Message Specification」も更新してください。
- ウィンドウはフレームレスです。ヘッダのドラッグ領域は CSS の `-webkit-app-region` で制御しています。
- Svelte 5 を使っていますが、コンポーネントは Svelte 4 互換の構文（`on:click`、`$store`、`export let`、`$:`）で書いています（legacy mode）。同じコンポーネント内で runes や `onclick` などの Svelte 5 構文と混在させないでください。エントリ（`main.ts`）は `new App()` ではなく `mount()` を使います。コンポーネントのスタイルは `<style lang="scss">` で書きます。
- `svelte-material-icons` は peerDependencies が Svelte 4 までなので、`package.json` の `overrides` で Svelte 5 を許可しています。
- TypeScript は 6 系です。7 系は svelte-check と typescript-eslint が未対応のため上げられません。`@types/node` は Electron に同梱された Node のメジャーバージョンに合わせます。

## コードスタイル

- Prettier: シングルクォート、セミコロンなし、printWidth 100、trailingComma なし、単一引数のアロー関数は括弧なし（`.prettierrc.yaml`）
- インデントは 2 スペース、改行は LF（`.editorconfig`）
- 関数には戻り値の型を明示します（`@electron-toolkit/eslint-config-ts`）。
- export はファイル末尾にまとめて `export { ... }` の形で書きます。
- コミットメッセージは英語の短い小文字の命令形です（例: `cache musics to be played next`、`fix type`）。

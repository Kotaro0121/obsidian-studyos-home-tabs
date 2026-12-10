const { Plugin, Platform } = require("obsidian");

// Hearth のホーム画面のビュータイプ（Hearth が registerView しているもの）
const HEARTH_VIEW_TYPE = "hearth-home-view";

module.exports = class StudyOSHomeTabsPlugin extends Plugin {
  onload() {
    this.hearthHandledLeaves = new WeakSet();

    if (Platform.isMobile) {
      // モバイルではリンク横取りは無効のまま（標準の挙動に委ねる）。
      // 代わりに、新規の空タブが残っていたら Hearth ホームに置き換える処理だけを担う。
      // Hearth 本体の置き換え判定は active-leaf-change で走るが、モバイルでは
      // 空タブの状態が確定する前に発火して空振りするため、レイアウト確定後の
      // layout-change で判定し直す。
      const checkEmptyLeaf = () => this.replaceEmptyLeafWithHearth();
      this.registerEvent(this.app.workspace.on("layout-change", checkEmptyLeaf));
      // 起動時点で既に空タブがアクティブな場合に備える
      this.app.workspace.onLayoutReady(checkEmptyLeaf);
      return;
    }

    // デスクトップは従来どおり：リンクを新しいタブで開く。
    // 新規タブの Hearth 置き換えは Hearth 本体の replaceNewTabs に委ね、ここでは扱わない。
    this.registerDomEvent(document, "click", (evt) => {
      // 修飾キー（Cmd, Ctrl, Shift, Alt）が押されている場合はObsidian標準の挙動に委ねる
      if (evt.metaKey || evt.ctrlKey || evt.shiftKey || evt.altKey) {
        return;
      }
      // 左クリック（またはタップ）以外は無視
      if (evt.button !== 0 && evt.button !== undefined) {
        return;
      }

      // クリックされた要素が内部リンク（a.internal-link）またはその子孫か確認
      const linkEl = evt.target.closest("a.internal-link");
      if (!linkEl) {
        return;
      }

      // リンク先テキストを取得
      const href = linkEl.getAttribute("data-href") || linkEl.getAttribute("href");
      if (!href) {
        return;
      }

      // 同じノート内の見出しアンカー（#... のみ）の場合は、ページ内移動としてそのまま処理
      if (href.startsWith("#")) {
        return;
      }

      // 現在のアクティブなファイルを確認
      const activeFile = this.app.workspace.getActiveFile();
      const sourcePath = activeFile ? activeFile.path : "";

      // リンク先が同じファイルへのアンカー（例: activeFile.basename#... または path#...）の場合も同一タブ内で移動
      if (activeFile) {
        const [targetPath] = href.split("#");
        if (targetPath === activeFile.basename || targetPath === activeFile.path || targetPath === "") {
          return;
        }
      }

      // ノートは新しいタブ、PDFはPDF++の既存タブ再利用・配置設定に委ねる
      evt.preventDefault();
      evt.stopPropagation();
      evt.stopImmediatePropagation();

      const targetPath = href.split("#")[0];
      if (targetPath.toLowerCase().endsWith(".pdf")) {
        // 第3引数を指定するとPDF++のsingleTabForSinglePDF処理を迂回する。
        this.app.workspace.openLinkText(href, sourcePath);
      } else {
        this.app.workspace.openLinkText(href, sourcePath, "tab");
      }
    }, true); // capture = true
  }

  // モバイル専用：直近の空タブが残っていたら Hearth ホームに置き換える
  replaceEmptyLeafWithHearth() {
    // Hearth が有効でない環境では何もしない（未登録のビュータイプを押し込まない）
    if (!this.app.plugins.enabledPlugins.has("hearth")) {
      return;
    }
    const leaf = this.app.workspace.getMostRecentLeaf(this.app.workspace.rootSplit);
    if (!leaf || this.hearthHandledLeaves.has(leaf)) {
      return;
    }
    if (leaf.getViewState().type !== "empty") {
      return;
    }
    // layout-change は連続して発火するため、同一リーフでは一度だけ実行する
    this.hearthHandledLeaves.add(leaf);
    leaf.setViewState({ type: HEARTH_VIEW_TYPE });
  }
};

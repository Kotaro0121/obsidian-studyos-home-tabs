const { Plugin, Platform } = require("obsidian");

module.exports = class StudyOSHomeTabsPlugin extends Plugin {
  onload() {
    // モバイルでは新しいタブで開く挙動を無効化する（標準の挙動に委ねる）
    if (Platform.isMobile) {
      return;
    }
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
};

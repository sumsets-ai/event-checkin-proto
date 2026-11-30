// 設定ファイル（ここだけ書き換えれば動くようにしています）
// 合言葉や鍵は、ここには書かないでください（このファイルは誰でも見られます）。
window.APP_CONFIG = {
  // true のあいだは「お試しモード」。LINEにもGoogleにもつながず、このパソコンの中だけで動きます。
  DEMO: true,

  // LINE Developers で作った LIFF アプリのID（来場者用・スタッフ用）
  LIFF_ID_VISITOR: "",
  LIFF_ID_STAFF: "",

  // Google Apps Script を「ウェブアプリ」として公開したときのURL（…/exec で終わるもの）
  GAS_URL: "",

  // 画面に出すイベント名
  EVENT_NAME: "神奈川トリマーイベント（試作）"
};

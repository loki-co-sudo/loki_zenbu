import { ToolScreen } from '@/app/layout/ToolScreen';
import styles from './PrivacyPage.module.css';

/**
 * プライバシーポリシー(ADR-0037)。Google AdSense の掲載ポリシー上、
 * 広告を出すサイトには利用者がアクセスできるプライバシーポリシーが必要なため、
 * 広告を足すのと同じ変更で用意した。設定画面下部からリンクする。
 */
export default function PrivacyPage() {
  return (
    <ToolScreen title="プライバシーポリシー">
      <div className={styles.page}>
        <section className={styles.section}>
          <h2 className={styles.heading}>このアプリが保存するデータ</h2>
          <p>
            カレンダー・メモ・ToDoなど、各ツールで入力した内容はすべてこの端末の中
            (IndexedDB)だけに保存されます。ロキ・ぜんぶ(Zenbu)にはサーバーが無く、
            入力内容が外部に送信されることはありません。
          </p>
        </section>

        <section className={styles.section}>
          <h2 className={styles.heading}>外部と通信する機能</h2>
          <p>次の機能だけは、その機能を使うために必要な範囲で外部と通信します。</p>
          <ul className={styles.list}>
            <li>天気予報: 選んだ地域の予報を取得するため、気象庁・Open-Meteoに地域コードや
              緯度経度(58地域の代表点、実際の位置情報は使いません)を送ります。</li>
            <li>広告: ホーム画面下部にGoogle AdSenseの広告を表示することがあります。表示・
              最適化のためにGoogleがCookie等を使うことがあります。
            </li>
          </ul>
          <a
            className={styles.linkRow}
            href="https://policies.google.com/technologies/ads"
            target="_blank"
            rel="noopener noreferrer"
          >
            Googleの広告に関するポリシーを見る ↗
          </a>
        </section>

        <section className={styles.section}>
          <h2 className={styles.heading}>アクセス解析・行動追跡</h2>
          <p>このアプリ自身がアクセス解析や行動追跡のためのログを送ることはありません。</p>
        </section>
      </div>
    </ToolScreen>
  );
}

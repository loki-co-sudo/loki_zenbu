import { expect, type Page } from '@playwright/test';

/**
 * 「スマホで本当に使えるか」を機械的に判定するための共通アサーション。
 *
 * 新しいツール画面の E2E を書くときは、必ずこの2つを呼ぶこと。
 * 人間が目視しなくてもレイアウト崩れと押しにくいボタンを検出できる。
 */

/**
 * 進行中のCSSアニメーション/トランジションが片付くのを待つ。
 *
 * 一覧に項目を追加した直後の `fadeIn`(買い物リストの行など)のような入場演出が
 * 終わる前に `getBoundingClientRect()` を読むと、Chromiumがそのフレームだけ
 * コンポジットレイヤーの都合でごくわずかに(0.00002px 程度)値をずらすことが
 * あり、`expectTapTargets` が「44px未満」と誤検出することがある(T-606で
 * 症状だけ記録されていたが未解決だった。買い物リストの追加直後のテストで
 * 実際に再現・特定した)。無限ループするアニメーション(スピナー等)を待ち続けて
 * テストがハングしないよう、短いタイムアウトで打ち切る。
 */
async function waitForAnimationsToSettle(page: Page): Promise<void> {
  await page
    .evaluate(() =>
      Promise.race([
        Promise.all(document.getAnimations().map((a) => a.finished.catch(() => {}))),
        new Promise((resolve) => setTimeout(resolve, 500)),
      ]),
    )
    .catch(() => {});
}

/** 横スクロールが発生していないこと。はみ出しは即座にスマホでは致命傷になる。 */
export async function expectNoHorizontalOverflow(page: Page): Promise<void> {
  const overflow = await page.evaluate(() => {
    const el = document.documentElement;
    return { scroll: el.scrollWidth, client: el.clientWidth };
  });
  expect(
    overflow.scroll,
    `横方向にはみ出している (scrollWidth=${overflow.scroll} > clientWidth=${overflow.client})`,
  ).toBeLessThanOrEqual(overflow.client + 1);
}

/**
 * 画面上の押せる要素がすべて指で押せる大きさ（44x44px 以上）であること。
 * Apple/Google 双方のガイドラインの下限。
 */
export async function expectTapTargets(page: Page, minSize = 44): Promise<void> {
  await waitForAnimationsToSettle(page);
  const tooSmall = await page.evaluate((min) => {
    const selector = [
      'button',
      'a[href]',
      '[role="button"]',
      'select',
      'textarea',
      // 検索欄や数値入力も指で押す対象。type=hidden だけ除く。
      'input:not([type="hidden"])',
      // <label><input class="srOnly"> の形は label 自体がタップ領域になる。
      'label:has(input)',
    ].join(', ');

    return [...document.querySelectorAll(selector)]
      .filter((el) => {
        const style = getComputedStyle(el);
        if (style.display === 'none' || style.visibility === 'hidden') return false;

        const r = el.getBoundingClientRect();
        // srOnly（clip-path で 1px に潰した要素）は見えないので対象外。
        if (r.width <= 1 || r.height <= 1) return false;
        // label に包まれた input は、押されるのは label の方なので二重に数えない。
        if (el.tagName === 'INPUT' && el.closest('label')) return false;

        return r.width < min || r.height < min;
      })
      .map((el) => {
        const r = el.getBoundingClientRect();
        const label = el.textContent?.trim().slice(0, 20) ?? '';
        // T-606調査用: 表示は丸めず生の値を出す(丸めた値だと"44x44"なのに
        // 実際は43.9台でしきい値未満、という食い違いが起きうるため)。
        // しきい値(min)も併記し、次に発生したときにこのメッセージだけで
        // 原因判定できるようにする。
        return `${el.tagName.toLowerCase()}"${label}" ${r.width}x${r.height} (min=${min})`;
      });
  }, minSize);

  expect(tooSmall, `${minSize}px 未満の操作要素がある: ${tooSmall.join(', ')}`).toEqual([]);
}

/** 上の2つをまとめて実行する。各ツールの E2E の締めに1行で置ける。 */
export async function expectMobileFriendly(page: Page): Promise<void> {
  await expectNoHorizontalOverflow(page);
  await expectTapTargets(page);
}

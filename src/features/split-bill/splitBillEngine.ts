/**
 * 割り勘の計算。純関数のみ(永続化するデータが無いので zustand ストアは持たない)。
 */

export type RoundingMethod = 'roundUp' | 'roundDown' | 'hostAbsorbs';

export type SplitResult = {
  /** 幹事以外の1人あたりの金額。 */
  perPerson: number;
  /** 幹事の金額。端数調整はすべてここに寄せる。 */
  hostAmount: number;
};

/**
 * 合計を人数(幹事を含む)で割る。
 *
 * **決めごと**: 幹事の金額は「合計 − 1人あたり×(人数−1)」の**残差として定義する**。
 * こうすると `1人あたり×人数 + 幹事の調整分 = 合計` は計算方法によらず常に成り立つ
 * (別々に検算する必要がない)。
 *
 * - `roundUp` / `roundDown`: 公平な取り分(合計÷人数)を100円単位で切上げ/切捨てた額を
 *   1人あたりの金額にする。
 * - `hostAbsorbs`: 100円単位の丸めはせず、円単位で切り捨てた額を1人あたりにする
 *   (100円未満の端数だけを幹事が持つ)。
 */
export function splitBill(total: number, people: number, method: RoundingMethod): SplitResult {
  const others = Math.max(0, people - 1);
  const fairShare = total / people;

  let perPerson: number;
  if (method === 'roundUp') {
    perPerson = Math.ceil(fairShare / 100) * 100;
  } else if (method === 'roundDown') {
    perPerson = Math.floor(fairShare / 100) * 100;
  } else {
    perPerson = Math.floor(fairShare);
  }

  const hostAmount = total - perPerson * others;
  return { perPerson, hostAmount };
}

// スタンプは決まった 4 つの絵文字だけ (自由な文字の反応は作らない)。並びは画面と GET feed の mine の順。
export const STAMPS = [
  { kind: "seen", emoji: "👀", label: "見たことある" },
  { kind: "scary", emoji: "😨", label: "こわい" },
  { kind: "odd", emoji: "🌀", label: "ふしぎ" },
  { kind: "nice", emoji: "✨", label: "いいな" },
] as const;

export type StampKind = (typeof STAMPS)[number]["kind"];

export const STAMP_KINDS = STAMPS.map((s) => s.kind);

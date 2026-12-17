import safe from "./fixtures/safe.json";
import plan from "./fixtures/plan.json";

const first = plan.payments[0];
const edit = (word: string) => word.slice(0, -1) + (word.endsWith("7") ? "6" : "7");
const recipient = first.recipient.slice(2);
const amount = BigInt(first.amount).toString(16).padStart(64, "0");

export const scenarios = {
  recipient: {
    name: "Recipient",
    base: first.recipient,
    display: "0x" + edit(recipient),
    before: recipient,
    after: edit(recipient),
    reason: "The last digit changed. The same amount would go to a different address if the token honours the call.",
    note: "Changed the last digit of the first recipient.",
  },
  amount: {
    name: "Amount",
    base: first.amount,
    display: (BigInt(first.amount) + BigInt(1)).toString(),
    before: amount,
    after: (BigInt(first.amount) + BigInt(1)).toString(16).padStart(64, "0"),
    reason: "The proposed transfer requests one extra unit. The comparison uses raw integers, without assuming token decimals.",
    note: "Increased the first amount by one raw unit.",
  },
  token: {
    name: "Token",
    base: first.token,
    display: "0x" + edit(first.token.slice(2)),
    before: first.token.slice(2),
    after: edit(first.token.slice(2)),
    reason: "The first call targets a different contract. A familiar transfer function cannot establish which asset will move.",
    note: "Changed the last digit of the first token address.",
  },
};
export type Scenario = keyof typeof scenarios;

// Change the first occurrence in a copy of this fixed public fixture only.
// The original digest cannot describe the new bytes.
export function proposal(key: Scenario) {
  const {before, after} = scenarios[key];
  if (!safe.data.includes(before) || before === after) throw Error("Example unavailable.");
  return { ...safe, safeTxHash: undefined, data: safe.data.replace(before, after) };
}

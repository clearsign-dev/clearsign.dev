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
    reason: "The address ends in " + first.recipient.at(-1) + " on the list and " + edit(recipient).at(-1) + " in the proposal. That points to a different recipient. Stop and check the full address.",
    note: "Changed the last digit of the first recipient.",
  },
  amount: {
    name: "Amount",
    base: first.amount,
    display: (BigInt(first.amount) + BigInt(1)).toString(),
    before: amount,
    after: (BigInt(first.amount) + BigInt(1)).toString(16).padStart(64, "0"),
    reason: "The proposal asks for one extra unit. These are the whole numbers in the payment instructions, before any decimal conversion.",
    note: "Increased the first amount by one raw unit.",
  },
  token: {
    name: "Token",
    base: first.token,
    display: "0x" + edit(first.token.slice(2)),
    before: first.token.slice(2),
    after: edit(first.token.slice(2)),
    reason: "The address of the token changed. A different contract can handle this payment, even when the amount and recipient match.",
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

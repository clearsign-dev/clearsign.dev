// A direct transfer lets us exercise the numeric boundary without claiming
// a MultiSend contract exists on these synthetic networks. Change only the list.
export function directTransfer(planText, recordText, chain) {
  const plan=JSON.parse(planText);
  const record=JSON.parse(recordText);
  plan.executor="direct";
  plan.payments=plan.payments.slice(0,1);
  record.operation=0;
  record.to=plan.payments[0].token;
  record.data="0xa9059cbb"+record.data.split("a9059cbb")[1].slice(0,128);
  delete record.safeTxHash;
  const left=JSON.stringify(plan).replace('"chainId":1,','"chainId":'+chain+',');
  return {mode:"list",left,right:JSON.stringify(record)};
}

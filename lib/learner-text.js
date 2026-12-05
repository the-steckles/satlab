// The suite's writing rules for learner text, shared by each lab's tests. Returns the rules a text breaks.
export function learnerTextFaults(t) {
  const out = [];
  if (t.includes(';')) out.push('has a semicolon');
  if (/(?<!noise )\bfloor\b/i.test(t) || /\bthe noise\b(?! floor| marker| figure|-like| power| softkey| bandwidth| temperature| density)|\bnoise level/i.test(t)) out.push('say "the noise floor"');
  return out;
}

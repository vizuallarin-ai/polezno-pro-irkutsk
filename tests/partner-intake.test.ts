import test from "node:test";
import assert from "node:assert/strict";
import { businessLeadSchema } from "../lib/leads-business";
import { PARTNER_INTAKE_OPTIONS, partnerIntakeMessage } from "../lib/partner-intake";

const proposal = "В нашей мастерской можно обсудить условия для гостей.";
const base = { name: "Тест", company: "Учебная организация", contact: "demo", taskType: "partner_program", message: proposal };

test("each suggested role enters the existing private CRM message, not a UTM, role or status field", () => {
  for (const { value, label } of PARTNER_INTAKE_OPTIONS) {
    const payload = { ...base, message: partnerIntakeMessage(base.taskType, value, proposal) };
    const accepted = businessLeadSchema.parse(payload);
    assert.deepEqual(Object.keys(accepted).sort(), Object.keys(base).sort());
    assert.equal(accepted.message, `Вид партнёрства: ${label}.\n${proposal}`);
  }
});

test("undecided, unknown and a switch back to another business task preserve the original message", () => {
  assert.equal(partnerIntakeMessage("partner_program", "", proposal), proposal);
  assert.equal(partnerIntakeMessage("partner_program", "unlisted", proposal), proposal);
  assert.equal(partnerIntakeMessage("city_program", "stamp_point", proposal), proposal);
});

test("optional role is not required for a valid proposal; existing required fields remain required", () => {
  assert.equal(businessLeadSchema.safeParse(base).success, true);
  for (const key of ["name", "company", "contact", "taskType", "message"] as const) {
    assert.equal(businessLeadSchema.safeParse({ ...base, [key]: "" }).success, false, key);
  }
});
